import Link from "next/link";
import { BookCover } from "@/components/BookCover";
import { GenreTags } from "@/components/GenreTags";
import {
  categorizeSubjects,
  parseSubjects,
  shortSummary,
} from "@/lib/genres";

type Props = {
  workId: string;
  title: string;
  authors: string;
  coverUrl?: string | null;
  meta?: string;
  subjects?: string | string[] | null;
  blurb?: string | null;
};

export function BookCard({
  workId,
  title,
  authors,
  coverUrl,
  meta,
  subjects,
  blurb,
}: Props) {
  const genres = categorizeSubjects(parseSubjects(subjects));
  const teaser = shortSummary(blurb, 110);

  return (
    <Link href={`/books/${workId}`} className="book-card">
      <div className="book-card-cover">
        <BookCover title={title} coverUrl={coverUrl} size="lg" />
      </div>
      <div className="book-card-body">
        <GenreTags genres={genres.slice(0, 2)} />
        <h3>{title}</h3>
        <p>{authors}</p>
        {teaser ? <p className="book-card-blurb">{teaser}</p> : null}
        {meta ? <span className="book-row-meta">{meta}</span> : null}
      </div>
    </Link>
  );
}
