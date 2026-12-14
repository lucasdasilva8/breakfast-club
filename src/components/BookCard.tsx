import Link from "next/link";
import { BookCover } from "@/components/BookCover";
import { GenreTags } from "@/components/GenreTags";
import { StarRating } from "@/components/StarRating";
import { WishlistAddButton } from "@/components/WishlistAddButton";
import { formatBlurb } from "@/lib/blurbs";
import { categorizeSubjects, parseSubjects } from "@/lib/genres";

type Props = {
  workId: string;
  title: string;
  authors: string;
  coverUrl?: string | null;
  meta?: string;
  subjects?: string | string[] | null;
  blurb?: string | null;
  average?: number | null;
  ratingCount?: number | null;
};

export function BookCard({
  workId,
  title,
  authors,
  coverUrl,
  meta,
  subjects,
  blurb,
  average,
  ratingCount,
}: Props) {
  const genres = categorizeSubjects(parseSubjects(subjects), 2);
  const { text: teaser, languageLabel } = formatBlurb(blurb, 110);
  const hasRating =
    typeof average === "number" &&
    typeof ratingCount === "number" &&
    ratingCount > 0;
  const href = `/books/${workId}`;

  return (
    <article className="book-card">
      <Link href={href} className="book-card-cover">
        <BookCover title={title} coverUrl={coverUrl} size="lg" />
        {hasRating ? (
          <span className="book-card-stars-badge" aria-hidden>
            ★ {average!.toFixed(1)}
          </span>
        ) : null}
      </Link>
      <div className="book-card-body">
        <GenreTags genres={genres} />
        <div className="book-card-title-row">
          <h3>
            <Link href={href}>{title}</Link>
          </h3>
          <WishlistAddButton workId={workId} title={title} />
        </div>
        <p>{authors}</p>
        <StarRating
          average={hasRating ? average! : 0}
          count={hasRating ? ratingCount! : 0}
          size="sm"
        />
        {teaser ? (
          <p className="book-card-blurb">
            {languageLabel ? (
              <span className="lang-badge">{languageLabel}</span>
            ) : null}
            {teaser}
          </p>
        ) : null}
        {meta ? <span className="book-row-meta">{meta}</span> : null}
      </div>
    </article>
  );
}
