import Link from "next/link";
import { BookCard } from "@/components/BookCard";
import { BookCover } from "@/components/BookCover";
import { BrowseRail } from "@/components/BrowseRail";
import { MarginNotePreview } from "@/components/MarginNotePreview";
import { Reveal } from "@/components/Reveal";
import {
  getCatalogPicks,
  getClubSuggestedBooks,
  getMarginNotePreview,
  getPopularBrowseBooks,
  getRecentlyAddedBooks,
  getSuggestedBooks,
  getTopCommentedBooks,
  getTopRatedBooks,
  takeDistinctBooks,
} from "@/lib/books";
import { coverUrlFromId, searchBooks, workIdFromKey } from "@/lib/openlibrary";
import { getSessionSafe } from "@/lib/session";

export const dynamic = "force-dynamic";

type ShelfBook = {
  id: string;
  openLibraryWorkId: string;
  title: string;
  authors: string;
  coverUrl?: string | null;
  subjects?: string | null;
  description?: string | null;
  meta?: string;
};

function Shelf({
  books,
}: {
  books: ShelfBook[];
}) {
  if (!books.length) return null;
  return (
    <div className="cover-grid">
      {books.map((book) => (
        <BookCard
          key={book.id || book.openLibraryWorkId}
          workId={book.openLibraryWorkId}
          title={book.title}
          authors={book.authors}
          coverUrl={book.coverUrl}
          subjects={book.subjects}
          blurb={book.description}
          meta={book.meta}
        />
      ))}
    </div>
  );
}

export default async function HomePage() {
  const session = await getSessionSafe();
  const signedIn = Boolean(session?.user);

  const [
    topRaw,
    suggestionsRaw,
    spotlight,
    clubSuggestedRaw,
    topRatedRaw,
    marginPreview,
    popularBrowse,
  ] = await Promise.all([
    getTopCommentedBooks(7, 16),
    getSuggestedBooks(session?.user?.id, 16),
    searchBooks("classic novels", 8).catch(() => []),
    getClubSuggestedBooks(12),
    getTopRatedBooks(12),
    getMarginNotePreview(),
    getPopularBrowseBooks(14),
  ]);

  const used = new Set<string>();

  const fromSpotlight = spotlight
    .map((doc) => ({
      id: doc.key,
      openLibraryWorkId: workIdFromKey(doc.key),
      title: doc.title,
      authors: (doc.author_name || ["Unknown"]).join(", "),
      coverUrl: coverUrlFromId(doc.cover_i, "L"),
      subjects: JSON.stringify(doc.subject || []),
      description: null as string | null,
    }))
    .filter((b) => Boolean(b.coverUrl));

  const heroPool = [
    ...topRaw,
    ...clubSuggestedRaw,
    ...fromSpotlight,
  ];
  const heroCovers = takeDistinctBooks(heroPool, used, 4);

  // Popular browse rail can overlap the hero visually; later shelves stay distinct.
  const browseRail = popularBrowse.slice(0, 14).map((book) => ({
    ...book,
    meta: book.commentCount
      ? `${book.commentCount} note${book.commentCount === 1 ? "" : "s"}`
      : "Open to read more",
  }));
  for (const book of browseRail) used.add(book.openLibraryWorkId);

  // Fetch curated fills + newest titles after we know what's already spoken for.
  const [starterPool, recentRaw] = await Promise.all([
    getCatalogPicks(24, [...used]),
    getRecentlyAddedBooks(16, [...used]),
  ]);

  const topBooks = takeDistinctBooks(
    topRaw.map((b) => ({
      ...b,
      meta: `${b.commentCount} note${b.commentCount === 1 ? "" : "s"} this week`,
    })),
    used,
    8
  );

  const clubActivity = takeDistinctBooks(
    [
      ...clubSuggestedRaw.map((b) => ({ ...b, meta: b.reason })),
      ...topRatedRaw.map((b) => ({ ...b, meta: b.reason })),
    ],
    used,
    8
  );

  const hasLiveActivity = topBooks.length > 0 || clubActivity.length > 0;

  // Only reserve starter titles when we will actually render that shelf.
  const starterShelf = !clubActivity.length
    ? takeDistinctBooks(
        starterPool.map((b) => ({
          ...b,
          meta: "Start here",
        })),
        used,
        8
      )
    : [];

  const personalSuggestions = signedIn
    ? takeDistinctBooks(
        suggestionsRaw.map((b) => ({
          ...b,
          meta: "reason" in b ? String(b.reason) : "For you",
        })),
        used,
        8
      )
    : [];

  // Guests with live activity get one extra distinct row (not a duplicate of above).
  const guestShelf =
    !signedIn && hasLiveActivity
      ? takeDistinctBooks(
          starterPool.map((b) => ({
            ...b,
            meta: "Club pick",
          })),
          used,
          8
        )
      : [];

  const signedInWantShelf = signedIn
    ? takeDistinctBooks(
        starterPool.map((b) => ({ ...b, meta: "Want to read pick" })),
        used,
        8
      )
    : [];

  const newOnShelf = takeDistinctBooks(
    recentRaw.map((b) => ({ ...b, meta: "New on the shelf" })),
    used,
    8
  );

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
              Browse popular books →
            </Link>
            {signedIn ? (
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
            <li>Scroll the shelf</li>
            <li>Chapter forums</li>
            <li>Quiet spoiler care</li>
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
        {browseRail.length ? (
          <Reveal>
            <section className="section" id="browse-popular">
              <div className="section-head">
                <div>
                  <h2>Browse popular books</h2>
                  <p className="section-intro">
                    Scroll through well-loved titles — tap a cover to read the
                    blurb, genres, and chapter list.
                  </p>
                </div>
                <Link href="/search" className="btn-secondary">
                  Full shelf →
                </Link>
              </div>
              <BrowseRail books={browseRail} />
            </section>
          </Reveal>
        ) : null}

        {topBooks.length ? (
          <Reveal>
            <section className="section" id="this-week">
              <div className="section-head">
                <div>
                  <h2>Top commented this week</h2>
                  <p className="section-intro">
                    Books gathering the most margin notes in the last seven
                    days.
                  </p>
                </div>
                <Link href="/search" className="btn-secondary">
                  Browse all →
                </Link>
              </div>
              <Shelf books={topBooks} />
            </section>
          </Reveal>
        ) : null}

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
            {marginPreview ? (
              <MarginNotePreview preview={marginPreview} />
            ) : null}
          </section>
        </Reveal>

        {clubActivity.length ? (
          <Reveal>
            <section className="section" id="club-suggests">
              <div className="section-head">
                <div>
                  <h2>Club suggests</h2>
                  <p className="section-intro">
                    What members are tipping others to read — and titles earning
                    the warmest ratings.
                  </p>
                </div>
                <Link href="/suggest" className="btn-secondary">
                  All suggestions →
                </Link>
              </div>
              <Shelf books={clubActivity} />
            </section>
          </Reveal>
        ) : (
          <Reveal>
            <section className="section" id="start-reading">
              <div className="section-head">
                <div>
                  <h2>Start reading with us</h2>
                  <p className="section-intro">
                    A quiet shelf of widely loved titles — open one, leave the
                    first margin note, and set the table for the club.
                  </p>
                </div>
                <Link href="/search" className="btn-secondary">
                  Browse the shelf →
                </Link>
              </div>
              <Shelf books={starterShelf} />
            </section>
          </Reveal>
        )}

        {signedIn && personalSuggestions.length ? (
          <Reveal>
            <section className="section" id="suggestions">
              <div className="section-head">
                <div>
                  <h2>For you</h2>
                  <p className="section-intro">
                    Picks drawn from your library and recent discussion — none
                    of these repeat the shelves above.
                  </p>
                </div>
                <Link href="/library" className="btn-secondary">
                  My library →
                </Link>
              </div>
              <Shelf books={personalSuggestions} />
            </section>
          </Reveal>
        ) : null}

        {signedInWantShelf.length ? (
          <Reveal>
            <section className="section" id="want-to-read">
              <div className="section-head">
                <div>
                  <h2>Want to read</h2>
                  <p className="section-intro">
                    Fresh titles ready to open — add any of them to your library.
                  </p>
                </div>
                <Link href="/search" className="btn-secondary">
                  Search more →
                </Link>
              </div>
              <Shelf books={signedInWantShelf} />
            </section>
          </Reveal>
        ) : null}

        {!signedIn && guestShelf.length && hasLiveActivity ? (
          <Reveal>
            <section className="section" id="guest-picks">
              <div className="section-head">
                <div>
                  <h2>More from the shelf</h2>
                  <p className="section-intro">
                    A second quiet row of titles — sign in later to get picks
                    from your own reading log.
                  </p>
                </div>
                <Link href="/login" className="btn-secondary">
                  Join the club →
                </Link>
              </div>
              <Shelf books={guestShelf} />
            </section>
          </Reveal>
        ) : null}

        {newOnShelf.length ? (
          <Reveal>
            <section className="section" id="new-on-shelf">
              <div className="section-head">
                <div>
                  <h2>New on the shelf</h2>
                  <p className="section-intro">
                    Freshly added titles — including books someone just opened
                    from search. They show up here for the whole club.
                  </p>
                </div>
                <Link href="/search?sort=newest" className="btn-secondary">
                  Newest first →
                </Link>
              </div>
              <Shelf books={newOnShelf} />
            </section>
          </Reveal>
        ) : null}
      </div>
    </>
  );
}
