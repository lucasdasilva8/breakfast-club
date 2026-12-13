import Link from "next/link";
import { auth, signOut } from "@/lib/auth";

export async function SiteHeader() {
  const session = await auth();

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand-mark">
          Breakfast Club
        </Link>
        <nav className="site-nav" aria-label="Main">
          <Link href="/search">Search</Link>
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
