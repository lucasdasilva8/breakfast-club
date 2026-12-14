import Link from "next/link";
import { signOut } from "@/lib/auth";
import { getSessionSafe } from "@/lib/session";
import { MobileNav } from "@/components/MobileNav";

export async function SiteHeader() {
  const session = await getSessionSafe();

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <header className="site-header">
      <div className="site-header-rail" aria-hidden />
      <div className="site-header-inner">
        <Link href="/" className="brand-lockup">
          <span className="brand-spines" aria-hidden>
            <span />
            <span />
            <span />
          </span>
          <span className="brand-lockup-text">
            <span className="brand-kicker">Morning reading circle</span>
            <span className="brand-mark">
              Breakfast <span className="brand-accent">Club</span>
            </span>
          </span>
        </Link>
        <MobileNav
          signedIn={Boolean(session?.user)}
          displayName={session?.user?.name?.split(" ")[0] || null}
          signOutAction={signOutAction}
        />
      </div>
      <div className="site-header-ledge" aria-hidden />
    </header>
  );
}
