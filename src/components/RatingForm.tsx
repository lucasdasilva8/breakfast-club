"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { rateBook } from "@/lib/actions";

const LABELS = ["", "Meh", "Fine", "Good", "Great", "Obsessed"] as const;

type Props = {
  bookId: string;
  workId: string;
  average: number;
  count: number;
  mine: number | null;
  signedIn: boolean;
};

export function RatingForm({
  bookId,
  workId,
  average,
  count,
  mine,
  signedIn,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [hover, setHover] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(mine);
  const [justRated, setJustRated] = useState(false);

  const preview = hover ?? selected ?? 0;

  function pick(stars: number) {
    if (!signedIn || pending) return;
    setSelected(stars);
    setJustRated(true);
    const fd = new FormData();
    fd.set("bookId", bookId);
    fd.set("workId", workId);
    fd.set("stars", String(stars));
    startTransition(async () => {
      await rateBook(fd);
      router.refresh();
      window.setTimeout(() => setJustRated(false), 1200);
    });
  }

  return (
    <div className={`rating-block beli${justRated ? " rated-pop" : ""}`}>
      <div className="rating-beli-top">
        <div className="rating-summary">
          <span className="rating-score">
            {count ? average.toFixed(1) : "—"}
          </span>
          <span className="rating-meta">
            {count
              ? `club avg · ${count} rating${count === 1 ? "" : "s"}`
              : "tap to rate"}
          </span>
        </div>
        {signedIn ? (
          <p className={`rating-label${preview ? " on" : ""}`}>
            {preview ? LABELS[preview] : "Rate it"}
          </p>
        ) : null}
      </div>

      {signedIn ? (
        <div
          className="rating-stars beli-stars"
          role="group"
          aria-label="Rate this book"
          onMouseLeave={() => setHover(null)}
        >
          {[1, 2, 3, 4, 5].map((stars) => (
            <button
              key={stars}
              type="button"
              className={
                preview >= stars ? "star-btn active" : "star-btn"
              }
              aria-label={`${stars} — ${LABELS[stars]}`}
              disabled={pending}
              onMouseEnter={() => setHover(stars)}
              onFocus={() => setHover(stars)}
              onClick={() => pick(stars)}
            >
              ★
            </button>
          ))}
        </div>
      ) : (
        <p className="muted-note">
          <a href={`/login?callbackUrl=/books/${workId}`}>Sign in</a> to rate in
          one tap.
        </p>
      )}

      {justRated && selected ? (
        <p className="rating-thanks" aria-live="polite">
          Saved · {LABELS[selected]}
        </p>
      ) : null}
    </div>
  );
}
