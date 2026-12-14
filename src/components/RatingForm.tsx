"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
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
  const [error, setError] = useState<string | null>(null);

  const preview = hover ?? selected ?? 0;
  const lastTap = useRef(0);

  function pick(stars: number) {
    if (!signedIn || pending) return;
    const now = Date.now();
    if (now - lastTap.current < 350) return;
    lastTap.current = now;
    setError(null);
    setSelected(stars);
    setJustRated(true);
    const fd = new FormData();
    fd.set("bookId", bookId);
    fd.set("workId", workId);
    fd.set("stars", String(stars));
    startTransition(async () => {
      try {
        const result = await rateBook(fd);
        if (!result?.ok) {
          setSelected(mine);
          setJustRated(false);
          setError(result?.message || "Couldn’t save that rating.");
          return;
        }
        router.refresh();
        window.setTimeout(() => setJustRated(false), 1200);
      } catch {
        setSelected(mine);
        setJustRated(false);
        setError("Couldn’t save that rating.");
      }
    });
  }

  return (
    <div className={`rating-block beli${justRated ? " rated-pop" : ""}`}>
      <div className="rating-beli-top">
        <div className="rating-summary">
          <span className="rating-score" aria-hidden>
            {count ? "★".repeat(Math.max(1, Math.round(average))) : "☆"}
          </span>
          <span className="rating-score-num">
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
              className={preview >= stars ? "star-btn active" : "star-btn"}
              aria-label={`${stars} — ${LABELS[stars]}`}
              aria-pressed={selected === stars}
              disabled={pending}
              onMouseEnter={() => setHover(stars)}
              onFocus={() => setHover(stars)}
              onClick={() => pick(stars)}
              onPointerUp={(e) => {
                // Touch / pen: click can be flaky on some browsers
                if (e.pointerType === "touch" || e.pointerType === "pen") {
                  pick(stars);
                }
              }}
            >
              ★
            </button>
          ))}
        </div>
      ) : (
        <p className="muted-note">
          <Link href={`/login?callbackUrl=/books/${workId}`}>Sign in</Link> to
          rate in one tap.
        </p>
      )}

      {justRated && selected ? (
        <p className="rating-thanks" aria-live="polite">
          Saved · {LABELS[selected]}
        </p>
      ) : null}
      {error ? (
        <p className="rating-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
