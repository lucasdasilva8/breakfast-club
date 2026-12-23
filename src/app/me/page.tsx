import Link from "next/link";
import { redirect } from "next/navigation";
import { BookCover } from "@/components/BookCover";
import { CopyProfileLink } from "@/components/CopyProfileLink";
import { GoalForm } from "@/components/GoalForm";
import {
  markNotificationsRead,
  updateReaderProfile,
} from "@/lib/actions";
import { auth } from "@/lib/auth";
import { listAcceptedFriends } from "@/lib/friends";
import { CLUB_CATEGORIES } from "@/lib/genres";
import { prisma } from "@/lib/prisma";
import { currentReadingYear, readingYear } from "@/lib/reading-dates";
import { BOOK_LOG_STATUSES } from "@/lib/types";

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
          authors: true,
          openLibraryWorkId: true,
          coverUrl: true,
        },
      },
      _count: { select: { comments: true, bookLogs: true } },
    },
  });

  if (!user) redirect("/login");

  const year = currentReadingYear();
  const [notifications, friends, shelfLogs, reading, goals] = await Promise.all([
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
      where: { userId: user.id },
      include: {
        book: {
          select: {
            title: true,
            authors: true,
            openLibraryWorkId: true,
            coverUrl: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.bookLog.findFirst({
      where: { userId: user.id, status: "READING" },
      include: {
        book: {
          select: {
            title: true,
            authors: true,
            openLibraryWorkId: true,
            coverUrl: true,
          },
        },
        currentChapter: { select: { title: true } },
      },
    }),
    prisma.readingGoal.findMany({
      where: { userId: user.id, year: { gte: year } },
    }),
  ]);

  const targets = Object.fromEntries(goals.map((g) => [g.year, g.target]));
  const readThisYear = shelfLogs.filter(
    (l) =>
      l.status === "FINISHED" &&
      l.finishedAt &&
      readingYear(l.finishedAt) === year
  ).length;
  const isNewProfile =
    !user.bio && !user.favoriteBook && !user.favoriteGenre;

  const counts = {
    WANT_TO_READ: shelfLogs.filter((l) => l.status === "WANT_TO_READ").length,
    READING: shelfLogs.filter((l) => l.status === "READING").length,
    FINISHED: shelfLogs.filter((l) => l.status === "FINISHED").length,
  };

  const shelfOptions = [
    ...shelfLogs.filter((l) => l.status === "FINISHED"),
    ...shelfLogs.filter((l) => l.status === "READING"),
    ...shelfLogs.filter((l) => l.status === "WANT_TO_READ"),
    ...shelfLogs.filter((l) => l.status === "DNF"),
  ].filter(
    (log, i, arr) =>
      arr.findIndex(
        (x) => x.book.openLibraryWorkId === log.book.openLibraryWorkId
      ) === i
  );

  const unread = notifications.filter((n) => !n.read).length;
  const favoriteOffShelf =
    user.favoriteBook &&
    !shelfOptions.some(
      (l) =>
        l.book.openLibraryWorkId === user.favoriteBook!.openLibraryWorkId
    );

  return (
    <div className="page-shell profile-page">
      <header className="me-hero">
        <div className="me-hero-copy">
          <p className="hero-eyebrow">Your profile</p>
          <h1 className="page-title">{user.name || "Reader"}</h1>
          {user.bio ? (
            <p className="reader-caption me-caption-preview">“{user.bio}”</p>
          ) : (
            <p className="muted-note">Add a caption below so friends know your vibe.</p>
          )}
          <div className="cta-row">
            <Link href={`/readers/${user.id}`} className="btn-primary">
              View public profile
            </Link>
            <Link href="/friends" className="btn-secondary">
              Friends
            </Link>
            <Link href="/library" className="btn-secondary">
              Library
            </Link>
            <Link href={`/readers/${user.id}/stats`} className="btn-secondary">
              Year in books
            </Link>
            <CopyProfileLink userId={user.id} />
          </div>
        </div>

        <aside className="me-stat-board" aria-label="Reading stats">
          <div className="me-stat">
            <span className="me-stat-value">{counts.FINISHED}</span>
            <span className="me-stat-label">Finished</span>
          </div>
          <div className="me-stat">
            <span className="me-stat-value">{counts.READING}</span>
            <span className="me-stat-label">Reading</span>
          </div>
          <div className="me-stat">
            <span className="me-stat-value">{counts.WANT_TO_READ}</span>
            <span className="me-stat-label">Want</span>
          </div>
          <div className="me-stat">
            <span className="me-stat-value">{friends.length}</span>
            <span className="me-stat-label">Friends</span>
          </div>
          <div className="me-stat">
            <span className="me-stat-value">{user._count.comments}</span>
            <span className="me-stat-label">Notes</span>
          </div>
          <div className="me-stat">
            <span className="me-stat-value">{user._count.bookLogs}</span>
            <span className="me-stat-label">On shelf</span>
          </div>
        </aside>
      </header>

      <div className="profile-layout">
        <section className="profile-edit-panel">
          <h2>
            {isNewProfile ? "Set up your reader profile" : "Edit profile"}
          </h2>
          <p className="section-intro">
            {isNewProfile
              ? "Add a caption, a favorite book and a favorite genre so other readers can see if your taste lines up with theirs."
              : "Caption and favorites are always visible. You can set a favorite here or from any book page."}
          </p>

          {user.favoriteBook ? (
            <Link
              href={`/books/${user.favoriteBook.openLibraryWorkId}`}
              className="profile-fav-preview"
            >
              <BookCover
                title={user.favoriteBook.title}
                coverUrl={user.favoriteBook.coverUrl}
                size="md"
              />
              <div>
                <p className="reader-spot-label">Current favorite</p>
                <strong>{user.favoriteBook.title}</strong>
                <span>{user.favoriteBook.authors}</span>
              </div>
            </Link>
          ) : null}

          {/* Keyed so selects and radios show the saved values after submit */}
          <form
            key={[
              user.favoriteBook?.openLibraryWorkId,
              user.favoriteGenre,
              user.profileVisibility,
            ].join("|")}
            action={updateReaderProfile}
            className="profile-edit-form"
          >
            <label>
              Caption
              <textarea
                name="bio"
                rows={3}
                maxLength={160}
                defaultValue={user.bio}
                placeholder="Coffee, rainy chapters, slow burns…"
              />
              <span className="profile-char-hint">Up to 160 characters</span>
            </label>
            <label>
              Favorite book
              <select
                name="favoriteWorkId"
                defaultValue={user.favoriteBook?.openLibraryWorkId || ""}
              >
                <option value="">Pick from your shelf…</option>
                {favoriteOffShelf ? (
                  <option value={user.favoriteBook!.openLibraryWorkId}>
                    {user.favoriteBook!.title}
                  </option>
                ) : null}
                {BOOK_LOG_STATUSES.map(({ value, label }) => {
                  const group = shelfOptions.filter((l) => l.status === value);
                  if (!group.length) return null;
                  return (
                    <optgroup key={value} label={label}>
                      {group.map((log) => (
                        <option
                          key={log.book.openLibraryWorkId}
                          value={log.book.openLibraryWorkId}
                        >
                          {log.book.title}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </label>
            {!shelfOptions.length ? (
              <p className="muted-note">
                Nothing on your shelf yet.{" "}
                <Link href="/search">Find a book</Link> and tap “Set as
                favorite” on its page.
              </p>
            ) : null}
            {user.favoriteBook ? (
              <label className="profile-clear-fav">
                <input type="checkbox" name="clearFavorite" value="1" />
                Clear favorite
              </label>
            ) : null}
            <label>
              Favorite genre
              <select name="favoriteGenre" defaultValue={user.favoriteGenre}>
                <option value="">Work it out from my reading</option>
                {CLUB_CATEGORIES.map((genre) => (
                  <option key={genre} value={genre}>
                    {genre}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="privacy-options">
              <legend>Who can see your shelves, stats and notes?</legend>
              <label>
                <input
                  type="radio"
                  name="profileVisibility"
                  value="public"
                  defaultChecked={user.profileVisibility !== "friends"}
                />
                Everyone
              </label>
              <label>
                <input
                  type="radio"
                  name="profileVisibility"
                  value="friends"
                  defaultChecked={user.profileVisibility === "friends"}
                />
                Friends only
              </label>
            </fieldset>
            <button type="submit" className="btn-primary">
              Save profile
            </button>
          </form>
        </section>

        <aside className="profile-side">
          <section className="reader-panel">
            <h2>Reading goal</h2>
            <p className="muted-note">
              {targets[year]
                ? `${readThisYear} of ${targets[year]} books finished in ${year}.`
                : `How many books do you want to finish in a year?`}
            </p>
            {targets[year] ? (
              <div className="progress-row">
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${Math.min(100, (readThisYear / targets[year]) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ) : null}
            <GoalForm years={[year, year + 1]} targets={targets} />
          </section>

          {reading ? (
            <section className="reader-panel">
              <h2>Currently reading</h2>
              <Link
                href={`/books/${reading.book.openLibraryWorkId}`}
                className="profile-reading-row"
              >
                <BookCover
                  title={reading.book.title}
                  coverUrl={reading.book.coverUrl}
                  size="sm"
                />
                <div>
                  <strong>{reading.book.title}</strong>
                  <span>{reading.book.authors}</span>
                  {reading.currentChapter ? (
                    <em>On {reading.currentChapter.title}</em>
                  ) : null}
                </div>
              </Link>
            </section>
          ) : (
            <section className="reader-panel">
              <h2>Currently reading</h2>
              <p className="muted-note">
                Nothing marked yet.{" "}
                <Link href="/library">Open your library</Link>.
              </p>
            </section>
          )}

          <section className="reader-panel">
            <div className="section-head">
              <h2>Friends</h2>
              <Link href="/friends" className="btn-secondary btn-compact">
                Manage
              </Link>
            </div>
            {friends.length ? (
              <ul className="friend-chip-row">
                {friends.slice(0, 6).map((f) => (
                  <li key={f.id}>
                    <Link href={`/readers/${f.id}`} className="friend-chip">
                      <strong>{f.name || "Reader"}</strong>
                      {f.bio ? <span>{f.bio}</span> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted-note">
                <Link href="/friends">Find readers</Link> to start your circle.
              </p>
            )}
          </section>
        </aside>
      </div>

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
