import Link from "next/link";
import { notFound } from "next/navigation";
import { BookCover } from "@/components/BookCover";
import { GenreTags } from "@/components/GenreTags";
import {
  cheerCurrentRead,
  respondFriendRequest,
  sendFriendRequest,
} from "@/lib/actions";
import { auth } from "@/lib/auth";
import {
  getFriendshipStatus,
  getReaderProfile,
  listAcceptedFriends,
} from "@/lib/friends";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ userId: string }> };

export async function generateMetadata({ params }: Props) {
  const { userId } = await params;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });
  return { title: user?.name ? `${user.name}’s profile` : "Reader" };
}

export default async function ReaderProfilePage({ params }: Props) {
  const { userId } = await params;
  const session = await auth();
  const profile = await getReaderProfile(userId);
  if (!profile) notFound();

  const { user, reading, recentComments, cheerCount, likesToTalkAbout, commentThemes } =
    profile;

  const status = await getFriendshipStatus(session?.user?.id, userId);
  const friends =
    status === "friends" || status === "self"
      ? await listAcceptedFriends(userId)
      : [];

  const pendingIn =
    status === "pending_in" && session?.user?.id
      ? await prisma.friendship.findFirst({
          where: {
            fromUserId: userId,
            toUserId: session.user.id,
            status: "PENDING",
          },
        })
      : null;

  const alreadyCheered =
    status === "friends" && session?.user?.id && reading
      ? Boolean(
          await prisma.profileCheer.findUnique({
            where: {
              fromUserId_toUserId_bookId: {
                fromUserId: session.user.id,
                toUserId: userId,
                bookId: reading.bookId,
              },
            },
          })
        )
      : false;

  const display = user.name || "Reader";

  return (
    <div className="page-shell reader-profile">
      <header className="reader-hero">
        <div className="reader-hero-copy">
          <p className="hero-eyebrow">Reader profile</p>
          <h1 className="page-title">{display}</h1>
          {user.bio ? (
            <p className="reader-caption">“{user.bio}”</p>
          ) : (
            <p className="muted-note">No caption yet.</p>
          )}
          <p className="muted-note">
            {user._count.bookLogs} on shelf · {user._count.comments} notes
            {cheerCount ? ` · ${cheerCount} cheers` : ""}
          </p>

          <div className="cta-row reader-actions">
            {status === "self" ? (
              <Link href="/me" className="btn-primary">
                Edit profile
              </Link>
            ) : null}
            {status === "none" && session?.user ? (
              <form action={sendFriendRequest}>
                <input type="hidden" name="toUserId" value={userId} />
                <button type="submit" className="btn-primary">
                  Add friend
                </button>
              </form>
            ) : null}
            {status === "none" && !session?.user ? (
              <Link
                href={`/login?callbackUrl=/readers/${userId}`}
                className="btn-primary"
              >
                Sign in to add
              </Link>
            ) : null}
            {status === "pending_out" ? (
              <span className="reader-pill">Request sent</span>
            ) : null}
            {status === "pending_in" && pendingIn ? (
              <form action={respondFriendRequest} className="cta-row">
                <input type="hidden" name="friendshipId" value={pendingIn.id} />
                <button
                  type="submit"
                  name="decision"
                  value="accept"
                  className="btn-primary"
                >
                  Accept
                </button>
                <button
                  type="submit"
                  name="decision"
                  value="decline"
                  className="btn-secondary"
                >
                  Decline
                </button>
              </form>
            ) : null}
            {status === "friends" ? (
              <span className="reader-pill reader-pill-friends">Friends</span>
            ) : null}
            <Link href="/friends" className="btn-secondary">
              Find people
            </Link>
          </div>
        </div>

        <aside className="reader-spotlight">
          {user.favoriteBook ? (
            <Link
              href={`/books/${user.favoriteBook.openLibraryWorkId}`}
              className="reader-fav"
            >
              <BookCover
                title={user.favoriteBook.title}
                coverUrl={user.favoriteBook.coverUrl}
                size="md"
              />
              <div>
                <p className="reader-spot-label">Favorite</p>
                <strong>{user.favoriteBook.title}</strong>
                <span>{user.favoriteBook.authors}</span>
              </div>
            </Link>
          ) : (
            <div className="reader-fav reader-fav-empty">
              <p className="reader-spot-label">Favorite</p>
              <p>Not set yet.</p>
            </div>
          )}

          {reading ? (
            <div className="reader-reading">
              <Link href={`/books/${reading.book.openLibraryWorkId}`}>
                <BookCover
                  title={reading.book.title}
                  coverUrl={reading.book.coverUrl}
                  size="sm"
                />
              </Link>
              <div>
                <p className="reader-spot-label">Currently reading</p>
                <Link href={`/books/${reading.book.openLibraryWorkId}`}>
                  <strong>{reading.book.title}</strong>
                </Link>
                {reading.currentChapter ? (
                  <span>On {reading.currentChapter.title}</span>
                ) : null}
                {status === "friends" && session?.user && !alreadyCheered ? (
                  <form action={cheerCurrentRead}>
                    <input type="hidden" name="toUserId" value={userId} />
                    <input type="hidden" name="bookId" value={reading.bookId} />
                    <button type="submit" className="btn-secondary btn-compact">
                      Cheer this read
                    </button>
                  </form>
                ) : null}
                {alreadyCheered ? (
                  <span className="reader-pill">You cheered this</span>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="reader-reading reader-fav-empty">
              <p className="reader-spot-label">Currently reading</p>
              <p>Nothing marked right now.</p>
            </div>
          )}
        </aside>
      </header>

      <div className="reader-grid">
        <section className="reader-panel">
          <h2>Likes to talk about</h2>
          {commentThemes.length ? (
            <GenreTags genres={commentThemes} />
          ) : (
            <p className="muted-note">No chapter notes yet.</p>
          )}
          {likesToTalkAbout.length ? (
            <ul className="reader-talk-list">
              {likesToTalkAbout.map((book) => (
                <li key={book.workId}>
                  <Link href={`/books/${book.workId}`}>{book.title}</Link>
                  <span>
                    {book.count} note{book.count === 1 ? "" : "s"}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section className="reader-panel">
          <h2>Recent notes</h2>
          {recentComments.length ? (
            <ul className="reader-note-list">
              {recentComments.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/books/${c.chapter.book.openLibraryWorkId}/chapters/${c.chapterId}`}
                  >
                    {c.chapter.book.title} · {c.chapter.title}
                  </Link>
                  <p>{c.body.slice(0, 140)}{c.body.length > 140 ? "…" : ""}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted-note">Quiet so far.</p>
          )}
        </section>

        {(status === "friends" || status === "self") && (
          <section className="reader-panel reader-panel-wide">
            <div className="section-head">
              <h2>Friends</h2>
              {status === "self" ? (
                <Link href="/friends" className="btn-secondary btn-compact">
                  Manage
                </Link>
              ) : null}
            </div>
            {friends.length ? (
              <ul className="friend-chip-row">
                {friends.map((f) => (
                  <li key={f.id}>
                    <Link href={`/readers/${f.id}`} className="friend-chip">
                      <strong>{f.name || "Reader"}</strong>
                      {f.bio ? <span>{f.bio}</span> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted-note">No friends on the list yet.</p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
