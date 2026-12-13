import Link from "next/link";
import { signOut } from "@/lib/auth";
import { getSessionSafe } from "@/lib/session";

export async function SiteHeader() {
  const session = await getSessionSafe();

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand-mark">
          Breakfast <span className="brand-accent">Club</span>
        </Link>
        <nav className="site-nav" aria-label="Main">
          <Link href="/search">Search</Link>
          <Link href="/forums">Forums</Link>
          <Link href="/suggest">Suggest</Link>
          <Link href="/library">Library</Link>
          <Link href="/top" className="nav-muted">
            Top
          </Link>
          {session?.user ? (
            <>
              <Link href="/me" className="nav-cta">
                {session.user.name?.split(" ")[0] || "Profile"}
              </Link>
              <form
                action={async () => {
                  "use server";
                  await signOut({ redirectTo: "/" });
                }}
              >
                <button type="submit" className="nav-button">
                  Sign out
                </button>
              </form>
            </>
          ) : (
            <Link href="/login" className="btn-primary btn-compact">
              Join →
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
