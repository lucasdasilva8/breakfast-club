"use client";

import { useState } from "react";
import { proxiedCoverUrl } from "@/lib/covers";

type Props = {
  title: string;
  coverUrl?: string | null;
  size?: "sm" | "md" | "lg" | "hero";
};

export function BookCover({ title, coverUrl, size = "md" }: Props) {
  const [failed, setFailed] = useState(false);
  const src = proxiedCoverUrl(coverUrl);
  const sizeClass =
    size === "sm"
      ? "cover-sm"
      : size === "lg"
        ? "cover-lg"
        : size === "hero"
          ? "cover-hero"
          : "cover-md";

  if (src && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={`Cover of ${title}`}
        className={`book-cover ${sizeClass}`}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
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
