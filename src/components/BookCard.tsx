import Link from "next/link";
import { BookCover } from "@/components/BookCover";

type Props = {
  workId: string;
  title: string;
  authors: string;
  coverUrl?: string | null;
  meta?: string;
};

export function BookCard({ workId, title, authors, coverUrl, meta }: Props) {
  return (
    <Link href={`/books/${workId}`} className="book-card">
      <div className="book-card-cover">
        <BookCover title={title} coverUrl={coverUrl} size="lg" />
      </div>
      <div className="book-card-body">
        <h3>{title}</h3>
        <p>{authors}</p>
        {meta ? <span className="book-row-meta">{meta}</span> : null}
      </div>
    </Link>
  );
}
