import Link from "next/link";
import { redirect } from "next/navigation";
import { BookRow } from "@/components/BookRow";
import { CsvImportForm } from "@/components/CsvImportForm";
import { Reveal } from "@/components/Reveal";
import { auth } from "@/lib/auth";
import { compileLibraryTaste } from "@/lib/library-taste";
import { prisma } from "@/lib/prisma";
import { BOOK_LOG_STATUSES } from "@/lib/types";

export const metadata = { title: "My Library" };
export const dynamic = "force-dynamic";

export default async function LibraryPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/library");
  }

  const userId = session.user.id;

  const [logs, ratings] = await Promise.all([
    prisma.bookLog.findMany({
      where: { userId },
      include: {
        book: true,
        currentChapter: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.bookRating.findMany({
      where: { userId },
      select: { bookId: true, stars: true },
    }),
  ]);

  const starsByBook = new Map(ratings.map((r) => [r.bookId, r.stars]));
  const counts = Object.fromEntries(
    BOOK_LOG_STATUSES.map(({ value }) => [
      value,
      logs.filter((l) => l.status === value).length,
    ])
  ) as Record<(typeof BOOK_LOG_STATUSES)[number]["value"], number>;

  const taste = compileLibraryTaste(
    logs.map((log) => ({
      status: log.status,
      subjects: log.book.subjects,
      stars: starsByBook.get(log.bookId) ?? null,
    }))
  );

  const displayName = session.user.name?.split(" ")[0] || "Your";

  return (
    <div className="page-shell library-page">
      <Reveal>
        <header className="library-hero">
          <div className="library-hero-copy">
            <p className="hero-eyebrow">Personal shelves</p>
            <h1 className="page-title">
              {displayName === "Your" ? "My library" : `${displayName}’s library`}
            </h1>
            <p className="section-intro">
              Track what you’re craving, mid-chapter, or finished — then jump
              straight into the conversation around each book.
            </p>
            <div className="cta-row library-hero-ctas">
              <Link href="/search" className="btn-primary">
                Add books →
              </Link>
              <a href="#library-shelves" className="btn-secondary">
                Jump to shelves
              </a>
            </div>
          </div>

          <aside className="library-hero-aside" aria-label="Library snapshot">
            <div className="library-stat-grid">
              {BOOK_LOG_STATUSES.map(({ value, label }) => (
                <div key={value} className="library-stat">
                  <span className="library-stat-value">{counts[value]}</span>
                  <span className="library-stat-label">{label}</span>
                </div>
              ))}
            </div>
            <Link href="/search" className="library-add-tile">
              <span className="library-add-plus" aria-hidden>
                +
              </span>
              <span>
                <strong>Find something new</strong>
                <em>Browse popular titles and tap to add</em>
              </span>
            </Link>
          </aside>
        </header>
      </Reveal>

      <div className="library-layout">
        <div className="library-main" id="library-shelves">
          {!logs.length ? (
            <Reveal>
              <section className="library-empty game-panel">
                <h2>Your shelves are waiting</h2>
                <p>
                  Start with a popular title, or import an old Goodreads /
                  StoryGraph list from the side panel.
                </p>
                <Link href="/search" className="btn-primary">
                  Browse books to add →
                </Link>
              </section>
            </Reveal>
          ) : (
            BOOK_LOG_STATUSES.map(({ value, label }) => {
              const shelf = logs.filter((l) => l.status === value);
              if (!shelf.length) return null;
              return (
                <Reveal key={value}>
                  <section className="shelf-block library-shelf">
                    <div className="section-head">
                      <div>
                        <h2>{label}</h2>
                        <p className="section-intro">
                          {shelf.length} title{shelf.length === 1 ? "" : "s"}
                          {value === "READING"
                            ? " in progress"
                            : value === "FINISHED"
                              ? " behind you"
                              : " queued up"}
                        </p>
                      </div>
                      <Link href="/search" className="btn-secondary btn-compact">
                        Add more
                      </Link>
                    </div>
                    <div className="book-grid">
                      {shelf.map((log) => {
                        const stars = starsByBook.get(log.bookId);
                        const chapterMeta = log.currentChapter
                          ? `On ${log.currentChapter.title}`
                          : undefined;
                        const ratingMeta =
                          stars && stars > 0
                            ? `${"★".repeat(stars)}${"☆".repeat(5 - stars)}`
                            : undefined;
                        return (
                          <BookRow
                            key={log.id}
                            workId={log.book.openLibraryWorkId}
                            title={log.book.title}
                            authors={log.book.authors}
                            coverUrl={log.book.coverUrl}
                            subjects={log.book.subjects}
                            meta={[chapterMeta, ratingMeta]
                              .filter(Boolean)
                              .join(" · ")}
                          />
                        );
                      })}
                      <Link href="/search" className="library-shelf-add">
                        <span aria-hidden>+</span>
                        Add a book
                      </Link>
                    </div>
                  </section>
                </Reveal>
              );
            })
          )}
        </div>

        <aside className="library-aside">
          <Reveal>
            <section className="taste-panel">
              <p className="taste-kicker">Your reading map</p>
              <h2>{taste.headline}</h2>
              <p className="taste-detail">{taste.detail}</p>

              {taste.themes.length ? (
                <ul className="taste-bars" aria-label="Themes you return to">
                  {taste.themes.map((theme) => (
                    <li key={theme.label}>
                      <div className="taste-bar-label">
                        <span>{theme.label}</span>
                        <span>{Math.round(theme.share * 100)}%</span>
                      </div>
                      <div
                        className="taste-bar-track"
                        role="presentation"
                      >
                        <div
                          className="taste-bar-fill"
                          style={{
                            width: `${Math.max(8, Math.round(theme.share * 100))}%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <Link href="/search" className="taste-empty-cta">
                  Browse a few books to seed your map →
                </Link>
              )}

              {taste.ratedCount > 0 ? (
                <p className="muted-note taste-foot">
                  Built from {taste.loggedCount} shelf
                  {taste.loggedCount === 1 ? "" : "s"} and {taste.ratedCount}{" "}
                  rating{taste.ratedCount === 1 ? "" : "s"}.
                </p>
              ) : taste.loggedCount > 0 ? (
                <p className="muted-note taste-foot">
                  Rate finished books to sharpen this map.
                </p>
              ) : null}
            </section>
          </Reveal>

          <Reveal>
            <CsvImportForm compact />
          </Reveal>
        </aside>
      </div>
    </div>
  );
}
