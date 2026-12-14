import Link from "next/link";
import { redirect } from "next/navigation";
import { markNotificationsRead } from "@/lib/actions";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

export default async function MePage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/me");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      _count: { select: { comments: true, bookLogs: true } },
    },
  });

  if (!user) redirect("/login");

  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: {
      book: { select: { title: true, openLibraryWorkId: true } },
      chapter: { select: { id: true, title: true } },
      fromUser: { select: { name: true } },
    },
  });

  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div className="page-shell">
      <h1 className="page-title">{user.name || "Reader"}</h1>
      <p className="section-intro">
        {user.email}
        {user.image ? " · signed in with linked account" : null}
      </p>
      <p className="muted-note">
        {user._count.bookLogs} book{user._count.bookLogs === 1 ? "" : "s"} on your
        shelves · {user._count.comments} margin note
        {user._count.comments === 1 ? "" : "s"}
      </p>
      <div className="cta-row" style={{ marginTop: "1.5rem" }}>
        <Link href="/library" className="btn-primary">
          My library
        </Link>
        <Link href="/search" className="btn-secondary">
          Find a book
        </Link>
      </div>

      <section className="section" style={{ marginTop: "2rem" }}>
        <div className="section-head">
          <div>
            <h2>Buddy pings</h2>
            <p className="section-intro">
              {unread
                ? `${unread} unread — friends reaching chapters you annotated.`
                : "Quiet for now. Buddy reads will ping you here."}
            </p>
          </div>
          {unread ? (
            <form action={markNotificationsRead}>
              <button type="submit" className="btn-secondary btn-compact">
                Mark all read
              </button>
            </form>
          ) : null}
        </div>

        {notifications.length ? (
          <ul className="notify-list">
            {notifications.map((n) => (
              <li
                key={n.id}
                className={`notify-item${n.read ? "" : " unread"}`}
              >
                <p>{n.message}</p>
                {n.book && n.chapter ? (
                  <Link
                    href={`/books/${n.book.openLibraryWorkId}/chapters/${n.chapter.id}`}
                  >
                    Open {n.chapter.title} →
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-state">No buddy pings yet.</p>
        )}
      </section>
    </div>
  );
}
