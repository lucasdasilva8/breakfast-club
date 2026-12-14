import Link from "next/link";
import { BookCard } from "@/components/BookCard";

type RailBook = {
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

type Props = {
  books: RailBook[];
  browseHref?: string;
};

export function BrowseRail({ books, browseHref = "/search" }: Props) {
  if (!books.length) return null;

  return (
    <div className="browse-rail-wrap">
      <div className="browse-rail" tabIndex={0} aria-label="Popular books">
        {books.map((book) => (
          <div key={book.id} className="browse-rail-card">
            <BookCard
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
          </div>
        ))}
      </div>
      <p className="browse-rail-hint muted-note">
        Swipe or scroll sideways ·{" "}
        <Link href={browseHref}>See the full shelf</Link>
      </p>
    </div>
  );
}
