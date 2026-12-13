type Props = {
  title: string;
  coverUrl?: string | null;
  size?: "sm" | "md" | "lg" | "hero";
};

export function BookCover({ title, coverUrl, size = "md" }: Props) {
  const sizeClass =
    size === "sm"
      ? "cover-sm"
      : size === "lg"
        ? "cover-lg"
        : size === "hero"
          ? "cover-hero"
          : "cover-md";

  if (coverUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={coverUrl}
        alt={`Cover of ${title}`}
        className={`book-cover ${sizeClass}`}
        loading="lazy"
        decoding="async"
      />
    );
  }

  return (
    <div
      className={`book-cover book-cover-fallback ${sizeClass}`}
      aria-hidden
    >
      <span>{title.slice(0, 1)}</span>
    </div>
  );
}
