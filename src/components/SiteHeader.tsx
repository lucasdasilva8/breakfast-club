import Link from "next/link";
import { signOut } from "@/lib/auth";
import { countPendingRequests } from "@/lib/friends";
import { getSessionSafe } from "@/lib/session";
import { MobileNav } from "@/components/MobileNav";

export async function SiteHeader() {
  const session = await getSessionSafe();
  const pendingRequests = session?.user?.id
    ? await countPendingRequests(session.user.id)
    : 0;

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand-lockup brand-lockup-simple">
          <span className="brand-mark">
            Breakfast <span className="brand-accent">Club</span>
          </span>
        </Link>
        <MobileNav
          signedIn={Boolean(session?.user)}
          displayName={session?.user?.name?.split(" ")[0] || null}
          signOutAction={signOutAction}
          pendingRequests={pendingRequests}
        />
      </div>
    </header>
  );
}
