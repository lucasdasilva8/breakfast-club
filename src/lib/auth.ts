import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import type { Provider } from "next-auth/providers";
import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  DUMMY_PASSWORD_HASH,
  checkAuthRateLimit,
  clearAuthRateLimit,
  clientIpFromHeaders,
  sanitizeDisplayName,
  validateEmail,
  validatePassword,
} from "@/lib/security";

const BCRYPT_ROUNDS = 12;

const providers: Provider[] = [
  Credentials({
    id: "credentials",
    name: "Email",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
      name: { label: "Name", type: "text" },
      mode: { label: "Mode", type: "text" },
    },
    async authorize(credentials) {
      const emailRaw = credentials?.email?.toString() ?? "";
      const password = credentials?.password?.toString() ?? "";
      const mode = credentials?.mode?.toString() || "login";
      const name = sanitizeDisplayName(credentials?.name?.toString());

      const emailCheck = validateEmail(emailRaw);
      if (!emailCheck.ok) return null;
      const email = emailRaw.trim().toLowerCase();

      const passwordCheck = validatePassword(password, {
        forRegister: mode === "register",
      });
      if (!passwordCheck.ok) return null;

      const headerList = await headers();
      const ip = clientIpFromHeaders(headerList);
      const rateKeys = [`ip:${ip}`, `email:${email}`];
      const rate = checkAuthRateLimit(rateKeys);
      if (!rate.allowed) return null;

      if (mode === "register") {
        const existing = await prisma.user.findUnique({ where: { email } });
        if (existing) {
          // Same cost path as a failed login — avoid email enumeration timing.
          await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
          return null;
        }

        const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
        const user = await prisma.user.create({
          data: {
            email,
            name: name || email.split("@")[0]?.slice(0, 60) || "Reader",
            passwordHash,
          },
        });
        clearAuthRateLimit([`email:${email}`]);
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        };
      }

      const user = await prisma.user.findUnique({
        where: { email },
        include: {
          accounts: { where: { provider: "credentials" } },
        },
      });

      let hash = user?.passwordHash ?? null;
      // Legacy accounts stored the hash on Account.access_token
      if (!hash && user?.accounts[0]?.access_token) {
        hash = user.accounts[0].access_token;
      }

      const valid = await bcrypt.compare(password, hash || DUMMY_PASSWORD_HASH);
      if (!user || !hash || !valid) return null;

      if (!user.passwordHash && hash) {
        await prisma.user.update({
          where: { id: user.id },
          data: { passwordHash: hash },
        });
      }

      clearAuthRateLimit([`email:${email}`]);
      return {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
      };
    },
  }),
];

if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
  providers.push(
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    })
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh JWT once a day
  },
  trustHost: true,
  providers,
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string;
      }
      return session;
    },
  },
});
