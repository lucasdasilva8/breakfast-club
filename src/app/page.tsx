import Link from "next/link";
import { BookCard } from "@/components/BookCard";
import { BookCover } from "@/components/BookCover";
import { BrowseRail } from "@/components/BrowseRail";
import { HowItWorks } from "@/components/HowItWorks";
import { MarginNotePreview } from "@/components/MarginNotePreview";
import { Reveal } from "@/components/Reveal";
import {
  getCatalogPicks,
  getClubSuggestedBooks,
  getMarginNotePreview,
  getPopularBrowseBooks,
  getRatingsForBookIds,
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
  average?: number;
  ratingCount?: number;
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
          average={book.average}
          ratingCount={book.ratingCount}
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
  const heroCovers = takeDistinctBooks(heroPool, used, 6);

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

  const ratingIds = [
    ...browseRail,
    ...topBooks,
    ...clubActivity,
    ...starterShelf,
    ...personalSuggestions,
    ...guestShelf,
    ...signedInWantShelf,
    ...newOnShelf,
  ].map((b) => b.id);
  const ratingMap = await getRatingsForBookIds(ratingIds);
  function withStars<T extends { id: string }>(books: T[]) {
    return books.map((book) => {
      const rating = ratingMap.get(book.id);
      return {
        ...book,
        average: rating?.average,
        ratingCount: rating?.count,
      };
    });
  }
  const browseRailRated = withStars(browseRail);
  const topBooksRated = withStars(topBooks);
  const clubActivityRated = withStars(clubActivity);
  const starterShelfRated = withStars(starterShelf);
  const personalSuggestionsRated = withStars(personalSuggestions);
  const guestShelfRated = withStars(guestShelf);
  const signedInWantShelfRated = withStars(signedInWantShelf);
  const newOnShelfRated = withStars(newOnShelf);

  return (
    <>
      <section className="hero hero-split">
        <div className="hero-copy">
          <Link href="/daily" className="hero-shelfle-sign">
            Play Shelfle
          </Link>
          <h1 className="hero-brand">Breakfast Club.</h1>
          <p className="hero-lede">Chapter notes with other readers.</p>
          <div className="cta-row">
            <Link href="/search" className="btn-primary">
              Browse books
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
        </div>
        <div className="hero-visual" aria-hidden={heroCovers.length === 0}>
          <div className="cover-stack">
            {heroCovers.map((book, i) => (
              <Link
                key={book.id || book.openLibraryWorkId}
                href={`/books/${book.openLibraryWorkId}`}
                className={`cover-stack-item cover-stack-${(i % 4) + 1}`}
              >
                <BookCover
                  title={book.title}
                  coverUrl={book.coverUrl}
                  size="hero"
                />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="page-shell tight">
        {browseRailRated.length ? (
          <Reveal>
            <section className="section" id="browse-popular">
              <div className="section-head">
                <div>
                  <h2>Popular books</h2>
                  <p className="section-intro">Tap a cover to open it.</p>
                </div>
                <Link href="/search" className="btn-secondary">
                  Full shelf →
                </Link>
              </div>
              <BrowseRail books={browseRailRated} />
            </section>
          </Reveal>
        ) : null}

        {topBooksRated.length ? (
          <Reveal>
            <section className="section" id="this-week">
              <div className="section-head">
                <div>
                  <h2>Busy this week</h2>
                  <p className="section-intro">Most chapter notes lately.</p>
                </div>
                <Link href="/search" className="btn-secondary">
                  Browse all →
                </Link>
              </div>
              <Shelf books={topBooksRated} />
            </section>
          </Reveal>
        ) : null}

        <Reveal>
          <section className="section club-about" id="about-club">
            <h2>The quiet version</h2>
            <p className="hero-support">
              Read on your own schedule. Meet in the margins — leave notes,
              reply chapter by chapter, and keep a library of what you’re
              reading. No book text is hosted here; bring your copy and find the
              chapter you’re on.
            </p>
            <ul className="hero-points">
              <li>Scroll the shelf</li>
              <li>Chapter forums</li>
              <li>Quiet spoiler care</li>
            </ul>
          </section>
        </Reveal>

        <Reveal>
          <HowItWorks />
        </Reveal>

        {marginPreview ? (
          <Reveal>
            <section className="section">
              <MarginNotePreview preview={marginPreview} />
            </section>
          </Reveal>
        ) : null}

        {clubActivity.length ? (
          <Reveal>
            <section className="section" id="club-suggests">
              <div className="section-head">
                <div>
                  <h2>Club suggests</h2>
                  <p className="section-intro">Member tips and top ratings.</p>
                </div>
                <Link href="/suggest" className="btn-secondary">
                  All suggestions →
                </Link>
              </div>
              <Shelf books={clubActivityRated} />
            </section>
          </Reveal>
        ) : (
          <Reveal>
            <section className="section" id="start-reading">
              <div className="section-head">
                <div>
                  <h2>Start here</h2>
                  <p className="section-intro">Good first books for the club.</p>
                </div>
                <Link href="/search" className="btn-secondary">
                  Browse the shelf →
                </Link>
              </div>
              <Shelf books={starterShelfRated} />
            </section>
          </Reveal>
        )}

        {signedIn && personalSuggestions.length ? (
          <Reveal>
            <section className="section" id="suggestions">
              <div className="section-head">
                <div>
                  <h2>For you</h2>
                  <p className="section-intro">Based on your shelf.</p>
                </div>
                <Link href="/library" className="btn-secondary">
                  My library →
                </Link>
              </div>
              <Shelf books={personalSuggestionsRated} />
            </section>
          </Reveal>
        ) : null}

        {signedInWantShelf.length ? (
          <Reveal>
            <section className="section" id="want-to-read">
              <div className="section-head">
                <div>
                  <h2>Want to read</h2>
                  <p className="section-intro">Add any of these to your library.</p>
                </div>
                <Link href="/search" className="btn-secondary">
                  Search more →
                </Link>
              </div>
              <Shelf books={signedInWantShelfRated} />
            </section>
          </Reveal>
        ) : null}

        {!signedIn && guestShelf.length && hasLiveActivity ? (
          <Reveal>
            <section className="section" id="guest-picks">
              <div className="section-head">
                <div>
                  <h2>More books</h2>
                  <p className="section-intro">Sign in later for personal picks.</p>
                </div>
                <Link href="/login" className="btn-secondary">
                  Join the club →
                </Link>
              </div>
              <Shelf books={guestShelfRated} />
            </section>
          </Reveal>
        ) : null}

        {newOnShelf.length ? (
          <Reveal>
            <section className="section" id="new-on-shelf">
              <div className="section-head">
                <div>
                  <h2>New on the shelf</h2>
                  <p className="section-intro">Just added.</p>
                </div>
                <Link href="/search?sort=newest" className="btn-secondary">
                  Newest first →
                </Link>
              </div>
              <Shelf books={newOnShelfRated} />
            </section>
          </Reveal>
        ) : null}
      </div>
    </>
  );
}
