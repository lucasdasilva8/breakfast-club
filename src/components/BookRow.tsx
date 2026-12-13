import Link from "next/link";
import { BookCover } from "@/components/BookCover";
import { GenreTags } from "@/components/GenreTags";
import { categorizeSubjects, parseSubjects } from "@/lib/genres";

type Props = {
  workId: string;
  title: string;
  authors: string;
  coverUrl?: string | null;
  meta?: string;
  subjects?: string | string[] | null;
};

export function BookRow({
  workId,
  title,
  authors,
  coverUrl,
  meta,
  subjects,
}: Props) {
  const genres = categorizeSubjects(parseSubjects(subjects), 2);

  return (
    <Link href={`/books/${workId}`} className="book-row">
      <BookCover title={title} coverUrl={coverUrl} size="sm" />
      <div className="book-row-text">
        <GenreTags genres={genres} />
        <h3>{title}</h3>
        <p>{authors}</p>
        {meta ? <span className="book-row-meta">{meta}</span> : null}
      </div>
    </Link>
  );
}
