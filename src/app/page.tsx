import Link from "next/link";
import { BookCard } from "@/components/BookCard";
import { BookCover } from "@/components/BookCover";
import { Reveal } from "@/components/Reveal";
import {
  getCatalogPicks,
  getClubSuggestedBooks,
  getSuggestedBooks,
  getTopCommentedBooks,
  getTopRatedBooks,
} from "@/lib/books";
import { coverUrlFromId, searchBooks, workIdFromKey } from "@/lib/openlibrary";
import { getSessionSafe } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSessionSafe();
  const [topBooks, suggestions, spotlight, wantToRead, clubSuggested, topRated] =
    await Promise.all([
      getTopCommentedBooks(7, 8),
      getSuggestedBooks(session?.user?.id, 8),
      searchBooks("classic novels", 6).catch(() => []),
      getCatalogPicks(8),
      getClubSuggestedBooks(8),
      getTopRatedBooks(8),
    ]);

  const fromSpotlight = spotlight.map((doc) => ({
    id: doc.key,
    openLibraryWorkId: workIdFromKey(doc.key),
    title: doc.title,
    authors: (doc.author_name || ["Unknown"]).join(", "),
    coverUrl: coverUrlFromId(doc.cover_i, "L"),
  }));

  const heroSeen = new Set<string>();
  const heroCovers = [...topBooks, ...fromSpotlight]
    .filter((book) => {
      const key = book.openLibraryWorkId;
      if (heroSeen.has(key)) return false;
      heroSeen.add(key);
      return true;
    })
    .slice(0, 4);

  return (
    <>
      <section className="hero hero-split">
        <div className="hero-copy">
          <p className="hero-eyebrow">A chapter-by-chapter reading circle</p>
          <h1 className="hero-brand">Breakfast Club.</h1>
          <p className="hero-lede">
            Read on your own schedule. Meet in the margins — leave notes,
            reply chapter by chapter, and keep a quiet library of what you’re
            reading.
          </p>
          <p className="hero-support">
            No book text hosted here. Bring your copy, find the chapter you’re
            on, and talk with fellow readers.
          </p>
          <div className="cta-row">
            <Link href="/search" className="btn-primary">
              Find a book →
            </Link>
            {session?.user ? (
              <Link href="/library" className="btn-secondary">
                My library
              </Link>
            ) : (
              <Link href="/login" className="btn-secondary">
                Join the club
              </Link>
            )}
          </div>
          <ul className="hero-points">
            <li>Chapter forums</li>
            <li>Reading log</li>
            <li>Weekly picks</li>
          </ul>
        </div>
        <div className="hero-visual" aria-hidden={heroCovers.length === 0}>
          <div className="cover-stack">
            {heroCovers.map((book, i) => (
              <Link
                key={book.id || book.openLibraryWorkId}
                href={`/books/${book.openLibraryWorkId}`}
                className={`cover-stack-item cover-stack-${i + 1}`}
              >
                <BookCover
                  title={book.title}
                  coverUrl={book.coverUrl}
                  size="lg"
                />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="page-shell tight">
        <Reveal>
          <section className="section" id="this-week">
            <div className="section-head">
              <div>
                <h2>Top commented this week</h2>
                <p className="section-intro">
                  Books gathering the most margin notes in the last seven days.
                </p>
              </div>
              <Link href="/search" className="btn-secondary">
                Browse all →
              </Link>
            </div>
            {topBooks.length ? (
              <div className="cover-grid">
                {topBooks.map((book) => (
                  <BookCard
                    key={book.id}
                    workId={book.openLibraryWorkId}
                    title={book.title}
                    authors={book.authors}
                    coverUrl={book.coverUrl}
                    subjects={book.subjects}
                    blurb={book.description}
                    meta={`${book.commentCount} comment${book.commentCount === 1 ? "" : "s"}`}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-panel">
                <p className="empty-state">
                  The table is set, but nobody’s left a note yet.{" "}
                  <Link href="/search">Open a book</Link> and start the first
                  conversation.
                </p>
                {spotlight.length ? (
                  <div className="cover-grid">
                    {spotlight.slice(0, 4).map((doc) => (
                      <BookCard
                        key={doc.key}
                        workId={workIdFromKey(doc.key)}
                        title={doc.title}
                        authors={(doc.author_name || ["Unknown"]).join(", ")}
                        coverUrl={coverUrlFromId(doc.cover_i, "L")}
                        subjects={doc.subject}
                        meta="Start a thread"
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            )}
            <p className="muted-note" style={{ marginTop: "1.25rem" }}>
              Full weekly rankings by category are coming on the{" "}
              <Link href="/top">Top</Link> tab.
            </p>
          </section>
        </Reveal>

        <Reveal>
          <section className="section values-section">
            <h2>How the club works</h2>
            <div className="values-grid">
              <article>
                <h3>Read alone</h3>
                <p>
                  Keep your own pace and edition. We never host the book text —
                  only the conversation around it.
                </p>
              </article>
              <article>
                <h3>Talk by chapter</h3>
                <p>
                  Each chapter is its own quiet forum. Leave a note, reply to
                  others, and stay spoiler-kind.
                </p>
              </article>
              <article>
                <h3>Log your shelf</h3>
                <p>
                  Want to read, currently reading, finished — jump back to the
                  chapter you’re on in one click.
                </p>
              </article>
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section className="section" id="club-suggests">
            <div className="section-head">
              <div>
                <h2>Club suggests</h2>
                <p className="section-intro">
                  What members are tipping others to read — plus top-rated
                  titles.
                </p>
              </div>
              <Link href="/suggest" className="btn-secondary">
                All suggestions →
              </Link>
            </div>
            {clubSuggested.length || topRated.length ? (
              <div className="cover-grid">
                {(clubSuggested.length ? clubSuggested : topRated).map(
                  (book) => (
                    <BookCard
                      key={book.id}
                      workId={book.openLibraryWorkId}
                      title={book.title}
                      authors={book.authors}
                      coverUrl={book.coverUrl}
                      subjects={book.subjects}
                      blurb={book.description}
                      meta={book.reason}
                    />
                  )
                )}
              </div>
            ) : (
              <p className="empty-state">
                Rate a book or hit <strong>Suggest to the club</strong> on a
                title page to fill this shelf.
              </p>
            )}
          </section>
        </Reveal>

        <Reveal>
          <section className="section" id="want-to-read">
            <div className="section-head">
              <div>
                <h2>Want to read</h2>
                <p className="section-intro">
                  A rotating shelf of titles ready to open — add any of them to
                  your library when you’re signed in.
                </p>
              </div>
              <Link href="/search" className="btn-secondary">
                Search more →
              </Link>
            </div>
            {wantToRead.length ? (
              <div className="cover-grid">
                {wantToRead.map((book) => (
                  <BookCard
                    key={book.id}
                    workId={book.openLibraryWorkId}
                    title={book.title}
                    authors={book.authors}
                    coverUrl={book.coverUrl}
                    subjects={book.subjects}
                    blurb={book.description}
                    meta="Want to read pick"
                  />
                ))}
              </div>
            ) : (
              <p className="empty-state">
                Run <code>npm run seed:books</code> to fill this shelf, or{" "}
                <Link href="/search">search</Link> and open a few titles.
              </p>
            )}
          </section>
        </Reveal>

        <Reveal>
          <section className="section" id="suggestions">
            <div className="section-head">
              <div>
                <h2>Suggestions</h2>
                <p className="section-intro">
                  {session?.user
                    ? "Picks drawn from your library and recent discussion."
                    : "Warm-up titles from the catalog — sign in for picks from your shelves."}
                </p>
              </div>
              <Link href="/library" className="btn-secondary">
                My library →
              </Link>
            </div>
            {suggestions.length ? (
              <div className="cover-grid">
                {suggestions.map((book) => (
                  <BookCard
                    key={book.id}
                    workId={book.openLibraryWorkId}
                    title={book.title}
                    authors={book.authors}
                    coverUrl={book.coverUrl}
                    subjects={book.subjects}
                    blurb={book.description}
                    meta={"reason" in book ? String(book.reason) : undefined}
                  />
                ))}
              </div>
            ) : spotlight.length ? (
              <div className="cover-grid">
                {spotlight.map((doc) => (
                  <BookCard
                    key={doc.key}
                    workId={workIdFromKey(doc.key)}
                    title={doc.title}
                    authors={(doc.author_name || ["Unknown"]).join(", ")}
                    coverUrl={coverUrlFromId(doc.cover_i, "L")}
                    subjects={doc.subject}
                    meta="From the catalog"
                  />
                ))}
              </div>
            ) : (
              <p className="empty-state">
                Suggestions will appear as readers start logging books.{" "}
                <Link href="/search">Browse the catalog</Link> to begin.
              </p>
            )}
          </section>
        </Reveal>
      </div>
    </>
  );
}
