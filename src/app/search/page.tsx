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
  title: "Search",
};

const SORTS: { value: CatalogSort; label: string }[] = [
  { value: "title", label: "A–Z title" },
  { value: "rating", label: "Club rating" },
  { value: "popularity", label: "Popularity" },
  { value: "year", label: "Year published" },
  { value: "newest", label: "Newest added" },
];

function parseSort(raw?: string): CatalogSort {
  const allowed = SORTS.map((s) => s.value);
  return allowed.includes(raw as CatalogSort) ? (raw as CatalogSort) : "title";
}

export default async function SearchPage({ searchParams }: Props) {
  const params = await searchParams;
  const query = params.q?.trim() || "";
  const category = params.category?.trim() || "";
  const sort = parseSort(params.sort);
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

  return (
    <div className="page-shell">
      <h1 className="page-title">Search books</h1>
      <p className="section-intro">
        Browse the club shelf A–Z, filter by vibe, or search Open Library for
        something new.
      </p>

      <form className="catalog-filters" action="/search" method="get">
        <label className="catalog-search">
          <span>Search</span>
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
            : `${catalog.length} club title${catalog.length === 1 ? "" : "s"}${
                category ? ` in ${category}` : ""
              }${query ? ` matching “${query}”` : ""} · sorted by ${
                SORTS.find((s) => s.value === sort)?.label || "title"
              }`}
        </p>
        {(query || category || sort !== "title") && (
          <Link href="/search" className="text-button">
            Clear filters
          </Link>
        )}
      </div>

      {showingRemote ? (
        <div className="cover-grid">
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
        <div className="cover-grid">
          {catalog.map((book) => (
            <BookCard
              key={book.id}
              workId={book.openLibraryWorkId}
              title={book.title}
              authors={book.authors}
              coverUrl={book.coverUrl}
              subjects={book.subjects}
              blurb={book.description}
              meta={
                [
                  book.publishedYear ? String(book.publishedYear) : null,
                  book.average
                    ? `${book.average.toFixed(1)}★`
                    : null,
                  book.commentCount
                    ? `${book.commentCount} note${book.commentCount === 1 ? "" : "s"}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || undefined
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
