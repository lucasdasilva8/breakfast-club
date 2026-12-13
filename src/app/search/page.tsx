import Link from "next/link";
import { BookCard } from "@/components/BookCard";
import {
  coverUrlFromId,
  estimateChapterCount,
  searchBooks,
  workIdFromKey,
} from "@/lib/openlibrary";

type Props = {
  searchParams: Promise<{ q?: string }>;
};

export const metadata = {
  title: "Search",
};

export default async function SearchPage({ searchParams }: Props) {
  const { q } = await searchParams;
  const query = q?.trim() || "";
  const results = query ? await searchBooks(query, 24) : [];

  return (
    <div className="page-shell">
      <h1 className="page-title">Search books</h1>
      <p className="section-intro">
        Find a title from Open Library, then open its chapter forums.
      </p>
      <form className="search-form" action="/search" method="get">
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Title, author, or topic…"
          aria-label="Search books"
        />
        <button type="submit" className="btn-primary">
          Search
        </button>
      </form>

      {!query ? (
        <p className="empty-state">
          Try <Link href="/search?q=pride+and+prejudice">Pride and Prejudice</Link>,{" "}
          <Link href="/search?q=dune">Dune</Link>, or{" "}
          <Link href="/search?q=beloved+morrison">Beloved</Link>.
        </p>
      ) : results.length === 0 ? (
        <p className="empty-state">No works found for “{query}”.</p>
      ) : (
        <div className="cover-grid">
          {results.map((doc) => {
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
                  doc.number_of_pages_median
                    ? `~${estimateChapterCount(doc.number_of_pages_median)} chapters est.`
                    : undefined
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
