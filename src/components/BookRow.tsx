import Link from "next/link";
import { BookCover } from "@/components/BookCover";

type Props = {
  workId: string;
  title: string;
  authors: string;
  coverUrl?: string | null;
  meta?: string;
};

export function BookRow({ workId, title, authors, coverUrl, meta }: Props) {
  return (
    <Link href={`/books/${workId}`} className="book-row">
      <BookCover title={title} coverUrl={coverUrl} size="sm" />
      <div className="book-row-text">
        <h3>{title}</h3>
        <p>{authors}</p>
        {meta ? <span className="book-row-meta">{meta}</span> : null}
      </div>
    </Link>
  );
}
