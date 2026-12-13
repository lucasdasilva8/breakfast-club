import Link from "next/link";
import { BookRow } from "@/components/BookRow";
import { Reveal } from "@/components/Reveal";
import { auth } from "@/lib/auth";
import { getSuggestedBooks, getTopCommentedBooks } from "@/lib/books";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await auth();
  const [topBooks, suggestions] = await Promise.all([
    getTopCommentedBooks(7, 10),
    getSuggestedBooks(session?.user?.id, 8),
  ]);

  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <h1 className="hero-brand">Leaf &amp; Margin</h1>
          <p className="hero-lede">
            Read alone. Talk chapter by chapter — like a quiet forum in the
            margins of every book.
          </p>
          <p className="hero-support">
            No book text hosted here. Bring your own copy, find the chapter
            you’re on, and leave a note for fellow readers.
          </p>
          <div className="cta-row">
            <Link href="/search" className="btn-primary">
              Find a book
            </Link>
            {session?.user ? (
              <Link href="/library" className="btn-secondary">
                My library
              </Link>
            ) : (
              <Link href="/login" className="btn-secondary">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="page-shell">
        <Reveal>
          <section className="section" id="this-week">
            <h2>Top commented this week</h2>
            <p className="section-intro">
              Books gathering the most margin notes in the last seven days.
            </p>
            {topBooks.length ? (
              <div className="book-grid">
                {topBooks.map((book) => (
                  <BookRow
                    key={book.id}
                    workId={book.openLibraryWorkId}
                    title={book.title}
                    authors={book.authors}
                    coverUrl={book.coverUrl}
                    meta={`${book.commentCount} comment${book.commentCount === 1 ? "" : "s"} this week`}
                  />
                ))}
              </div>
            ) : (
              <p className="empty-state">
                The shelves are quiet this week.{" "}
                <Link href="/search">Open a book</Link> and leave the first
                note.
              </p>
            )}
            <p className="muted-note" style={{ marginTop: "1.25rem" }}>
              Full weekly rankings by category are coming on the{" "}
              <Link href="/top">Top</Link> tab.
            </p>
          </section>
        </Reveal>

        <Reveal>
          <section className="section" id="suggestions">
            <h2>Suggestions</h2>
            <p className="section-intro">
              {session?.user
                ? "Picks drawn from your library and recent discussion."
                : "Recently discussed titles — sign in for picks from your shelves."}
            </p>
            {suggestions.length ? (
              <div className="book-grid">
                {suggestions.map((book) => (
                  <BookRow
                    key={book.id}
                    workId={book.openLibraryWorkId}
                    title={book.title}
                    authors={book.authors}
                    coverUrl={book.coverUrl}
                    meta={"reason" in book ? String(book.reason) : undefined}
                  />
                ))}
              </div>
            ) : (
              <p className="empty-state">
                Suggestions will appear as readers start logging books and
                commenting. <Link href="/search">Browse the catalog</Link> to
                begin.
              </p>
            )}
          </section>
        </Reveal>
      </div>
    </>
  );
}
