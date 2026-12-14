import Link from "next/link";
import { BookCard } from "@/components/BookCard";
import { browseCatalog, type CatalogSort } from "@/lib/books";
import { CLUB_CATEGORIES } from "@/lib/genres";
import {
  coverUrlFromId,
  estimateChapterCount,
  searchBooks,
  workIdFromKey,
} from "@/lib/openlibrary";

type Props = {
  searchParams: Promise<{
    q?: string;
    category?: string;
    sort?: string;
    source?: string;
  }>;
};

export const metadata = {
  title: "Browse",
};

const SORTS: { value: CatalogSort; label: string }[] = [
  { value: "popularity", label: "Popular to browse" },
  { value: "title", label: "A–Z title" },
  { value: "rating", label: "Club rating" },
  { value: "year", label: "Year published" },
  { value: "newest", label: "Newest added" },
];

function parseSort(raw: string | undefined, hasQuery: boolean): CatalogSort {
  const allowed = SORTS.map((s) => s.value);
  if (raw && allowed.includes(raw as CatalogSort)) return raw as CatalogSort;
  // Landing on Browse with no search → popular shelf first.
  return hasQuery ? "title" : "popularity";
}

export default async function SearchPage({ searchParams }: Props) {
  const params = await searchParams;
  const query = params.q?.trim() || "";
  const category = params.category?.trim() || "";
  const sort = parseSort(params.sort, Boolean(query));
  const wantRemote = params.source === "web" && Boolean(query);

  const catalog = await browseCatalog({
    query: wantRemote ? "" : query,
    category,
    sort,
    limit: 160,
  });

  const remote =
    wantRemote && query
      ? await searchBooks(query, 24).catch(() => [])
      : [];

  const showingRemote = wantRemote && remote.length > 0;
  const browsing =
    !query && !category && (sort === "popularity" || !params.sort);

  return (
    <div className="page-shell">
      <h1 className="page-title">Browse books</h1>
      <p className="section-intro">
        Scroll the popular shelf, peek at blurbs and genres, then open a title
        to read about it and join the chapter talk. Search when you want
        something specific.
      </p>

      <div className="browse-chips" aria-label="Quick categories">
        <Link
          href="/search?sort=popularity"
          className={`browse-chip${browsing ? " active" : ""}`}
        >
          Popular
        </Link>
        {CLUB_CATEGORIES.slice(0, 8).map((c) => (
          <Link
            key={c}
            href={`/search?category=${encodeURIComponent(c)}&sort=popularity`}
            className={`browse-chip${category === c ? " active" : ""}`}
          >
            {c}
          </Link>
        ))}
      </div>

      <form className="catalog-filters" action="/search" method="get">
        <label className="catalog-search">
          <span>Search the shelf</span>
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Title, author, or topic…"
            aria-label="Search books"
          />
        </label>

        <label>
          <span>Category</span>
          <select name="category" defaultValue={category}>
            <option value="">All categories</option>
            {CLUB_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Sort by</span>
          <select name="sort" defaultValue={sort}>
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>

        <div className="catalog-filter-actions">
          <button type="submit" className="btn-primary">
            Show books →
          </button>
          {query ? (
            <button
              type="submit"
              name="source"
              value="web"
              className="btn-secondary"
            >
              Search the web
            </button>
          ) : null}
        </div>
      </form>

      <div className="catalog-toolbar">
        <p className="muted-note">
          {showingRemote
            ? `${remote.length} Open Library result${remote.length === 1 ? "" : "s"} for “${query}”`
            : browsing
              ? `${catalog.length} popular titles to scroll · tap any cover to read more`
              : `${catalog.length} club title${catalog.length === 1 ? "" : "s"}${
                  category ? ` in ${category}` : ""
                }${query ? ` matching “${query}”` : ""} · sorted by ${
                  SORTS.find((s) => s.value === sort)?.label || "popularity"
                }`}
        </p>
        {(query || category || (params.sort && params.sort !== "popularity")) && (
          <Link href="/search" className="text-button">
            Back to popular
          </Link>
        )}
      </div>

      {showingRemote ? (
        <div className="cover-grid browse-grid">
          {remote.map((doc) => {
            const workId = workIdFromKey(doc.key);
            return (
              <BookCard
                key={doc.key}
                workId={workId}
                title={doc.title}
                authors={(doc.author_name || ["Unknown author"]).join(", ")}
                coverUrl={coverUrlFromId(doc.cover_i, "L")}
                subjects={doc.subject}
                meta={
                  [
                    doc.first_publish_year
                      ? String(doc.first_publish_year)
                      : null,
                    doc.number_of_pages_median
                      ? `~${estimateChapterCount(doc.number_of_pages_median)} ch.`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Open Library"
                }
              />
            );
          })}
        </div>
      ) : catalog.length ? (
        <div className="cover-grid browse-grid">
          {catalog.map((book) => (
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
              meta={
                [
                  book.publishedYear ? String(book.publishedYear) : null,
                  book.commentCount
                    ? `${book.commentCount} note${book.commentCount === 1 ? "" : "s"}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Open to read more"
              }
            />
          ))}
        </div>
      ) : (
        <p className="empty-state">
          Nothing on the shelf matches that. Try another category, or{" "}
          {query ? (
            <Link href={`/search?q=${encodeURIComponent(query)}&source=web`}>
              search Open Library
            </Link>
          ) : (
            <Link href="/search?q=pride+and+prejudice&source=web">
              pull in a classic
            </Link>
          )}
          .
        </p>
      )}
    </div>
  );
}
