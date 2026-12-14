import Link from "next/link";
import { BookCard } from "@/components/BookCard";
import { getClubSuggestedBooks, getTopRatedBooks } from "@/lib/books";
import { prisma } from "@/lib/prisma";
import { getSessionSafe } from "@/lib/session";

export const metadata = { title: "Suggest" };
export const dynamic = "force-dynamic";

export default async function SuggestPage() {
  const session = await getSessionSafe();
  const [clubSuggested, topRated, recentNotes] = await Promise.all([
    getClubSuggestedBooks(16),
    getTopRatedBooks(8),
    prisma.bookSuggestion.findMany({
      orderBy: { createdAt: "desc" },
      take: 12,
      include: {
        book: true,
        user: { select: { name: true } },
      },
    }),
  ]);

  return (
    <div className="page-shell">
      <p className="hero-eyebrow">Club picks</p>
      <h1 className="page-title">What to read</h1>
      <p className="section-intro">
        Ratings and recommendations from Breakfast Club members. Open a book to
        rate it or suggest it to everyone else.
      </p>
      {!session?.user ? (
        <p className="muted-note" style={{ marginBottom: "1.5rem" }}>
          <Link href="/login?callbackUrl=/suggest">Sign in</Link> to rate titles
          and leave suggestions.
        </p>
      ) : null}

      <section className="section" style={{ borderTop: "none", paddingTop: 0 }}>
        <div className="section-head">
          <div>
            <h2>Suggested by the club</h2>
            <p className="section-intro">
              Books members have tipped for fellow readers.
            </p>
          </div>
          <Link href="/search" className="btn-secondary">
            Find a book →
          </Link>
        </div>
        {clubSuggested.length ? (
          <div className="cover-grid">
            {clubSuggested.map((book) => (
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
            ))}
          </div>
        ) : (
          <p className="empty-state">
            No suggestions yet — open a book and hit{" "}
            <strong>Suggest to the club</strong>.
          </p>
        )}
      </section>

      <section className="section">
        <h2>Top rated</h2>
        <p className="section-intro">Highest average stars from the club.</p>
        {topRated.length ? (
          <div className="cover-grid">
            {topRated.map((book) => (
              <BookCard
                key={book.id}
                workId={book.openLibraryWorkId}
                title={book.title}
                authors={book.authors}
                coverUrl={book.coverUrl}
                subjects={book.subjects}
                blurb={book.description}
                average={book.average}
                ratingCount={book.ratingCount}
                meta={book.reason}
              />
            ))}
          </div>
        ) : (
          <p className="empty-state">
            No ratings yet — be the first to leave stars on a book page.
          </p>
        )}
      </section>

      <section className="section">
        <h2>Recent pitches</h2>
        <p className="section-intro">Latest notes from people recommending reads.</p>
        {recentNotes.length ? (
          <div className="forum-list">
            {recentNotes.map((item) => (
              <Link
                key={item.id}
                href={`/books/${item.book.openLibraryWorkId}`}
                className="forum-row"
              >
                <div>
                  <h3>{item.book.title}</h3>
                  <p>
                    {(item.user.name || "A reader") +
                      (item.note ? ` — “${item.note}”` : " recommends this")}
                  </p>
                </div>
                <span className="forum-count">Open →</span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="empty-state">Pitches will show up here as people suggest books.</p>
        )}
      </section>
    </div>
  );
}
