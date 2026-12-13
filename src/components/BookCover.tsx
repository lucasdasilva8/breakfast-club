type Props = {
  title: string;
  coverUrl?: string | null;
  size?: "sm" | "md" | "lg";
};

export function BookCover({ title, coverUrl, size = "md" }: Props) {
  const dims =
    size === "sm"
      ? "h-28 w-20"
      : size === "lg"
        ? "h-56 w-40"
        : "h-40 w-28";

  if (coverUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={coverUrl}
        alt={`Cover of ${title}`}
        className={`book-cover ${dims}`}
      />
    );
  }

  return (
    <div className={`book-cover book-cover-fallback ${dims}`} aria-hidden>
      <span>{title.slice(0, 1)}</span>
    </div>
  );
}
