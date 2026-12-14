import Link from "next/link";
import { redirect } from "next/navigation";
import {
  markNotificationsRead,
  updateReaderProfile,
} from "@/lib/actions";
import { auth } from "@/lib/auth";
import { listAcceptedFriends } from "@/lib/friends";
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
      favoriteBook: {
        select: {
          title: true,
          openLibraryWorkId: true,
          coverUrl: true,
        },
      },
      _count: { select: { comments: true, bookLogs: true } },
    },
  });

  if (!user) redirect("/login");

  const [notifications, friends, finishedBooks, reading] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        book: { select: { title: true, openLibraryWorkId: true } },
        chapter: { select: { id: true, title: true } },
        fromUser: { select: { name: true, id: true } },
      },
    }),
    listAcceptedFriends(user.id),
    prisma.bookLog.findMany({
      where: { userId: user.id, status: "FINISHED" },
      include: {
        book: {
          select: { title: true, openLibraryWorkId: true },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 40,
    }),
    prisma.bookLog.findFirst({
      where: { userId: user.id, status: "READING" },
      include: {
        book: { select: { title: true, openLibraryWorkId: true } },
      },
    }),
  ]);

  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div className="page-shell">
      <header className="me-hero">
        <div>
          <p className="hero-eyebrow">Your desk</p>
          <h1 className="page-title">{user.name || "Reader"}</h1>
          <p className="section-intro">
            {user.email}
            {reading ? ` · reading ${reading.book.title}` : null}
          </p>
          <p className="muted-note">
            {user._count.bookLogs} shelf title
            {user._count.bookLogs === 1 ? "" : "s"} · {user._count.comments}{" "}
            note{user._count.comments === 1 ? "" : "s"} · {friends.length}{" "}
            friend{friends.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="cta-row">
          <Link href={`/readers/${user.id}`} className="btn-primary">
            Public profile
          </Link>
          <Link href="/friends" className="btn-secondary">
            Friends
          </Link>
          <Link href="/library" className="btn-secondary">
            Library
          </Link>
        </div>
      </header>

      <section className="section profile-edit-panel">
        <h2>Caption & favorite</h2>
        <p className="section-intro">
          Friends see this on your public profile. Keep the caption short.
        </p>
        <form action={updateReaderProfile} className="profile-edit-form">
          <label>
            Caption
            <textarea
              name="bio"
              rows={2}
              maxLength={160}
              defaultValue={user.bio}
              placeholder="Coffee, rainy chapters, slow burns…"
            />
          </label>
          <label>
            Favorite book (from your finished shelf)
            <select
              name="favoriteWorkId"
              defaultValue={user.favoriteBook?.openLibraryWorkId || ""}
            >
              <option value="">Pick one…</option>
              {finishedBooks.map((log) => (
                <option
                  key={log.book.openLibraryWorkId}
                  value={log.book.openLibraryWorkId}
                >
                  {log.book.title}
                </option>
              ))}
            </select>
          </label>
          {user.favoriteBook ? (
            <label className="profile-clear-fav">
              <input type="checkbox" name="clearFavorite" value="1" />
              Clear favorite
            </label>
          ) : (
            <p className="muted-note">
              Finish a book (or mark one finished) to choose a favorite.
            </p>
          )}
          <button type="submit" className="btn-primary">
            Save profile
          </button>
        </form>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Friends snapshot</h2>
            <p className="section-intro">
              {friends.length
                ? "Open a profile to cheer their current read."
                : "Add friends to see shelves and captions."}
            </p>
          </div>
          <Link href="/friends" className="btn-secondary btn-compact">
            Manage friends
          </Link>
        </div>
        {friends.length ? (
          <ul className="friend-chip-row">
            {friends.slice(0, 8).map((f) => (
              <li key={f.id}>
                <Link href={`/readers/${f.id}`} className="friend-chip">
                  <strong>{f.name || "Reader"}</strong>
                  {f.bio ? <span>{f.bio}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-state">
            <Link href="/friends">Find readers</Link> to start your circle.
          </p>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Pings</h2>
            <p className="section-intro">
              {unread
                ? `${unread} unread`
                : "Buddy reads, friend requests, and cheers land here."}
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
                {n.fromUser ? (
                  <Link href={`/readers/${n.fromUser.id}`}>
                    View {n.fromUser.name || "reader"} →
                  </Link>
                ) : null}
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
          <p className="empty-state">No pings yet.</p>
        )}
      </section>
    </div>
  );
}
