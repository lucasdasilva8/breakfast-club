type Props = {
  average: number;
  count?: number;
  size?: "sm" | "md";
  showCount?: boolean;
  className?: string;
};

/** Read-only club stars for shelves and cards. */
export function StarRating({
  average,
  count = 0,
  size = "sm",
  showCount = true,
  className = "",
}: Props) {
  if (!count || average <= 0) {
    return (
      <span className={`star-rating empty ${size} ${className}`.trim()}>
        <span className="star-rating-glyphs" aria-hidden>
          ★★★★★
        </span>
        <span className="star-rating-meta">No ratings yet</span>
      </span>
    );
  }

  const rounded = Math.round(average * 2) / 2;
  const full = Math.floor(rounded);
  const half = rounded - full >= 0.5;
  const label = `${average.toFixed(1)} out of 5 from ${count} rating${count === 1 ? "" : "s"}`;

  return (
    <span className={`star-rating ${size} ${className}`.trim()} title={label}>
      <span className="star-rating-glyphs" aria-hidden>
        {Array.from({ length: 5 }, (_, i) => {
          const n = i + 1;
          const on = n <= full || (half && n === full + 1);
          return (
            <span key={n} className={on ? "star on" : "star"}>
              ★
            </span>
          );
        })}
      </span>
      <span className="star-rating-meta">
        <strong>{average.toFixed(1)}</strong>
        {showCount ? ` · ${count}` : null}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
