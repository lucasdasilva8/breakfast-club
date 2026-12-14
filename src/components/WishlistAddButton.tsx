"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type MouseEvent } from "react";
import { addToWishlist } from "@/lib/actions";

type Props = {
  workId: string;
  title?: string;
};

export function WishlistAddButton({ workId, title }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  function onAdd(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (pending || saved) return;
    startTransition(async () => {
      const result = await addToWishlist(workId);
      if (result.needsLogin) {
        router.push(
          `/login?callbackUrl=${encodeURIComponent(`/books/${workId}`)}`
        );
        return;
      }
      if (result.ok) {
        setSaved(true);
        setHint(result.message || "Added");
        window.setTimeout(() => setHint(null), 1600);
      } else {
        setHint(result.message || "Couldn’t add");
        window.setTimeout(() => setHint(null), 1800);
      }
    });
  }

  return (
    <span className="wishlist-add-wrap">
      <button
        type="button"
        className={`wishlist-add-btn${saved ? " saved" : ""}`}
        onClick={onAdd}
        disabled={pending}
        aria-label={
          saved
            ? `${title || "Book"} on wishlist`
            : `Add ${title || "book"} to wishlist`
        }
        title={saved ? "On wishlist" : "Add to wishlist"}
      >
        {pending ? "…" : saved ? "✓" : "+"}
      </button>
      {hint ? <span className="wishlist-add-hint">{hint}</span> : null}
    </span>
  );
}
