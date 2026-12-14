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
        <Link
          href="/"
          className="brand-lockup brand-lockup-simple"
          data-tip="Breakfast Club — home"
          aria-label="Breakfast Club home"
          title="Breakfast Club — home"
        >
          <span className="brand-mark brand-mark-text">
            Breakfast <span className="brand-accent">Club</span>
          </span>
          <span className="brand-mark brand-mark-icon" aria-hidden>
            ☀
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
