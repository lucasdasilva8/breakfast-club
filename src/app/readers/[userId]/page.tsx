import Link from "next/link";
import { notFound } from "next/navigation";
import { BookCover } from "@/components/BookCover";
import { CopyProfileLink } from "@/components/CopyProfileLink";
import { GenreTags } from "@/components/GenreTags";
import { RemoveFriend } from "@/components/RemoveFriend";
import {
  cancelFriendRequest,
  cheerCurrentRead,
  respondFriendRequest,
  sendFriendRequest,
} from "@/lib/actions";
import { auth } from "@/lib/auth";
import {
  getFriendship,
  getReaderProfile,
  listAcceptedFriends,
} from "@/lib/friends";
import { prisma } from "@/lib/prisma";
import { canSeeReading } from "@/lib/privacy";
import {
  finishedInYear,
  loadReadingData,
  summarizeReading,
  tasteMatch,
  tasteOf,
} from "@/lib/reader-stats";
import { currentReadingYear } from "@/lib/reading-dates";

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

type CoverBook = {
  openLibraryWorkId: string;
  title: string;
  coverUrl: string | null;
};

function CoverRow({ books }: { books: CoverBook[] }) {
  return (
    <ul className="cover-row">
      {books.map((book) => (
        <li key={book.openLibraryWorkId}>
          <Link href={`/books/${book.openLibraryWorkId}`}>
            <BookCover title={book.title} coverUrl={book.coverUrl} size="sm" />
            <span>{book.title}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function ReaderProfilePage({ params }: Props) {
  const { userId } = await params;
  const session = await auth();
  const viewerId = session?.user?.id;

  const owner = await prisma.user.findUnique({
    where: { id: userId },
    select: { profileVisibility: true },
  });
  if (!owner) notFound();

  const { status, friendshipId } = await getFriendship(viewerId, userId);
  const canSee = canSeeReading(owner.profileVisibility, status);
  const profile = await getReaderProfile(userId, { canSee });
  if (!profile) notFound();

  const {
    user,
    reading,
    recentComments,
    cheerCount,
    likesToTalkAbout,
    commentThemes,
  } = profile;

  const year = currentReadingYear();
  const [data, shelves, goal] = canSee
    ? await Promise.all([
        loadReadingData(userId),
        prisma.shelf.findMany({
          where: { userId },
          orderBy: { name: "asc" },
          include: {
            items: {
              orderBy: { createdAt: "desc" },
              include: {
                book: {
                  select: {
                    title: true,
                    coverUrl: true,
                    openLibraryWorkId: true,
                  },
                },
              },
            },
          },
        }),
        prisma.readingGoal.findUnique({
          where: { userId_year: { userId, year } },
        }),
      ])
    : [null, [], null];

  const summary = data ? summarizeReading(data) : null;
  const taste = data ? tasteOf(data) : null;
  const match =
    data && viewerId && status !== "self"
      ? tasteMatch(await loadReadingData(viewerId), data)
      : null;
  const yearCount = data ? finishedInYear(data, year).length : 0;

  const friends =
    status === "friends" || status === "self"
      ? await listAcceptedFriends(userId)
      : [];

  const alreadyCheered =
    status === "friends" && viewerId && reading
      ? Boolean(
          await prisma.profileCheer.findUnique({
            where: {
              fromUserId_toUserId_bookId: {
                fromUserId: viewerId,
                toUserId: userId,
                bookId: reading.bookId,
              },
            },
          })
        )
      : false;

  const display = user.name || "Reader";

  // Chosen favorites are public; anything inferred needs access to their shelves
  let favorite: {
    title: string;
    authors: string;
    coverUrl: string | null;
    openLibraryWorkId: string;
  } | null = user.favoriteBook;
  let favoriteBookLabel = "Favorite";
  if (!favorite && data) {
    const stars = new Map(data.ratings.map((r) => [r.bookId, r.stars]));
    const top = data.logs
      .filter((l) => (stars.get(l.bookId) || 0) >= 4)
      .sort((a, b) => stars.get(b.bookId)! - stars.get(a.bookId)!)[0];
    if (top) {
      favorite = top.book;
      favoriteBookLabel = "Top rated";
    }
  }
  const genre = user.favoriteGenre || taste?.themes[0]?.label || "";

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
          {genre ? (
            <p className="muted-note">
              Favorite genre: <strong>{genre}</strong>
              {user.favoriteGenre ? "" : " (from their reading)"}
            </p>
          ) : null}
          {canSee ? (
            <p className="muted-note">
              {user._count.bookLogs} on shelf · {user._count.comments} notes
              {cheerCount ? ` · ${cheerCount} cheers` : ""}
            </p>
          ) : null}

          <div className="cta-row reader-actions">
            {status === "self" ? (
              <>
                <Link href="/me" className="btn-primary">
                  Edit profile
                </Link>
                <CopyProfileLink userId={userId} />
              </>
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
            {status === "pending_out" && friendshipId ? (
              <form action={cancelFriendRequest} className="cta-row">
                <input type="hidden" name="friendshipId" value={friendshipId} />
                <span className="reader-pill">Request sent</span>
                <button type="submit" className="btn-secondary btn-compact">
                  Cancel
                </button>
              </form>
            ) : null}
            {status === "pending_in" && friendshipId ? (
              <form action={respondFriendRequest} className="cta-row">
                <input type="hidden" name="friendshipId" value={friendshipId} />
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
              <>
                <span className="reader-pill reader-pill-friends">Friends</span>
                <RemoveFriend friendId={userId} name={display} />
              </>
            ) : null}
            <Link href="/friends" className="btn-secondary">
              Find people
            </Link>
          </div>
        </div>

        <aside className="reader-spotlight">
          {favorite ? (
            <Link
              href={`/books/${favorite.openLibraryWorkId}`}
              className="reader-fav"
            >
              <BookCover
                title={favorite.title}
                coverUrl={favorite.coverUrl}
                size="md"
              />
              <div>
                <p className="reader-spot-label">{favoriteBookLabel}</p>
                <strong>{favorite.title}</strong>
                <span>{favorite.authors}</span>
              </div>
            </Link>
          ) : (
            <div className="reader-fav reader-fav-empty">
              <p className="reader-spot-label">Favorite</p>
              <p>Not set yet.</p>
            </div>
          )}

          {!canSee ? null : reading ? (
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
                {reading.currentPage != null && reading.totalPages ? (
                  <span>
                    Page {reading.currentPage} of {reading.totalPages}
                  </span>
                ) : reading.currentChapter ? (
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

      {!canSee ? (
        <section className="reader-panel">
          <h2>Friends only</h2>
          <p className="muted-note">
            {display} shares shelves, stats and notes with friends.
          </p>
        </section>
      ) : null}

      {summary ? (
        <div className="stat-row" aria-label="Reading stats">
          <div className="me-stat">
            <span className="me-stat-value">{summary.booksRead}</span>
            <span className="me-stat-label">Books read</span>
          </div>
          <div className="me-stat">
            <span className="me-stat-value">
              {summary.pagesRead.toLocaleString("en-US")}
            </span>
            <span className="me-stat-label">Pages read</span>
          </div>
          <div className="me-stat">
            <span className="me-stat-value">
              {summary.averageRating ? summary.averageRating.toFixed(1) : "—"}
            </span>
            <span className="me-stat-label">Avg rating</span>
          </div>
          <div className="me-stat">
            <span className="me-stat-value">
              {goal ? `${yearCount}/${goal.target}` : yearCount}
            </span>
            <span className="me-stat-label">
              {goal ? `${year} goal` : `Read in ${year}`}
            </span>
          </div>
        </div>
      ) : null}
      {summary ? (
        <p className="year-picker">
          <Link href={`/readers/${userId}/stats`}>See the year in books →</Link>
        </p>
      ) : null}

      <div className="reader-grid">
        {match ? (
          <section className="reader-panel reader-panel-wide">
            <h2>Taste match</h2>
            {match.enough ? (
              <>
                <p className="match-score">{match.percent}%</p>
                <p className="muted-note">
                  {match.sharedGenres.length
                    ? `You both lean toward ${match.sharedGenres.join(", ")}.`
                    : "No genres in common yet."}
                </p>
                {match.bothRead.length ? (
                  <>
                    <p className="reader-spot-label">You both read</p>
                    <CoverRow
                      books={match.bothRead.slice(0, 8).map((l) => l.book)}
                    />
                  </>
                ) : null}
              </>
            ) : (
              <p className="muted-note">
                Not enough data yet — you each need at least 3 books on your
                shelves.
              </p>
            )}
          </section>
        ) : null}

        {summary ? (
          <section className="reader-panel reader-panel-wide">
            <h2>Shelves</h2>
            {summary.finished.length ? (
              <div className="shelf-preview">
                <h3>Recently finished</h3>
                <CoverRow
                  books={summary.finished.slice(0, 8).map((l) => l.book)}
                />
              </div>
            ) : null}
            {shelves.map((shelf) => (
              <div key={shelf.id} className="shelf-preview">
                <h3>
                  {shelf.name} · {shelf.items.length}
                </h3>
                <CoverRow books={shelf.items.slice(0, 8).map((i) => i.book)} />
              </div>
            ))}
            {!summary.finished.length && !shelves.length ? (
              <p className="muted-note">Nothing shelved yet.</p>
            ) : null}
          </section>
        ) : null}

        {canSee ? (
          <>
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
                      <p>
                        {c.body.slice(0, 140)}
                        {c.body.length > 140 ? "…" : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted-note">Quiet so far.</p>
              )}
            </section>
          </>
        ) : null}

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
