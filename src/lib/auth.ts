import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import type { Provider } from "next-auth/providers";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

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
      const email = credentials?.email?.toString().trim().toLowerCase();
      const password = credentials?.password?.toString();
      const mode = credentials?.mode?.toString() || "login";
      const name = credentials?.name?.toString().trim();

      if (!email || !password || password.length < 6) {
        return null;
      }

      if (mode === "register") {
        const existing = await prisma.user.findUnique({ where: { email } });
        if (existing) return null;

        const passwordHash = await bcrypt.hash(password, 10);
        const user = await prisma.user.create({
          data: {
            email,
            name: name || email.split("@")[0],
            passwordHash,
          },
        });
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
      if (!user) return null;

      let hash = user.passwordHash;
      // Legacy accounts stored the hash on Account.access_token
      if (!hash && user.accounts[0]?.access_token) {
        hash = user.accounts[0].access_token;
      }
      if (!hash) return null;

      const valid = await bcrypt.compare(password, hash);
      if (!valid) return null;

      if (!user.passwordHash && hash) {
        await prisma.user.update({
          where: { id: user.id },
          data: { passwordHash: hash },
        });
      }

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
  session: { strategy: "jwt" },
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
