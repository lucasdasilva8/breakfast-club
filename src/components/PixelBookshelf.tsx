"use client";

import type { CSSProperties } from "react";

type Spine = {
  w: number;
  h: number;
  color: string;
  trim: string;
  mark: "plain" | "band" | "gold" | "lines" | "crest" | "dot";
};

type ShelfRow = {
  books: Spine[];
};

const SPINE_PALETTE: { color: string; trim: string }[] = [
  { color: "#6b2b28", trim: "#c9a227" }, // oxblood
  { color: "#3d2a1f", trim: "#b08948" }, // espresso
  { color: "#2f3d2e", trim: "#a3b18a" }, // forest
  { color: "#243447", trim: "#c9b896" }, // navy
  { color: "#5c3d24", trim: "#e6c989" }, // walnut
  { color: "#7a3e1d", trim: "#f0d59a" }, // cognac
  { color: "#4a2c40", trim: "#d4a574" }, // plum
  { color: "#3a4a38", trim: "#d8c39a" }, // olive
  { color: "#8f3d2a", trim: "#f5d98a" }, // leather
  { color: "#2a3340", trim: "#9bb0c7" }, // slate
  { color: "#6e4b2a", trim: "#e8d5a3" }, // oak
  { color: "#4d2c1d", trim: "#c47a2c" }, // roasted
  { color: "#1f2a24", trim: "#8fbc6b" }, // deep moss
  { color: "#5a1f1a", trim: "#e8b86d" }, // garnet
  { color: "#3b2f4a", trim: "#cbb4d8" }, // dusk
];

const MARKS: Spine["mark"][] = ["plain", "band", "gold", "lines", "crest", "dot"];

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function buildLibrary(seed = 42, rows = 16, booksPerRow = 36): ShelfRow[] {
  const rand = mulberry32(seed);
  const out: ShelfRow[] = [];
  for (let r = 0; r < rows; r++) {
    const books: Spine[] = [];
    let filled = 0;
    while (filled < booksPerRow) {
      const palette = SPINE_PALETTE[Math.floor(rand() * SPINE_PALETTE.length)];
      const w = 0.85 + rand() * 1.4;
      const h = 78 + Math.floor(rand() * 22);
      const mark = MARKS[Math.floor(rand() * MARKS.length)];
      books.push({
        w,
        h,
        color: palette.color,
        trim: palette.trim,
        mark,
      });
      filled += 1;
      // occasional gap / thin pamphlet
      if (rand() > 0.92) {
        books.push({
          w: 0.45 + rand() * 0.35,
          h: 48 + Math.floor(rand() * 20),
          color: "#2a2118",
          trim: "#8b6a45",
          mark: "plain",
        });
      }
    }
    out.push({ books });
  }
  return out;
}

const LIBRARY = buildLibrary(20261214, 16, 36);

const FIREFLIES = Array.from({ length: 22 }, (_, i) => {
  const rand = mulberry32(9001 + i * 97);
  return {
    left: 4 + rand() * 92,
    top: 6 + rand() * 88,
    size: 3 + Math.floor(rand() * 4),
    delay: rand() * 8,
    duration: 7 + rand() * 10,
    driftX: 12 + rand() * 28,
    driftY: 10 + rand() * 22,
  };
});

type Props = {
  climbPct: number;
  pullRow?: number | null;
  pullIndex?: number | null;
  pullTier?: string | null;
};

export function PixelBookshelf({
  climbPct,
  pullRow = null,
  pullIndex = null,
  pullTier = null,
}: Props) {
  const shift = Math.min(52, climbPct * 0.52);

  return (
    <div
      className="px-shelf-world"
      aria-hidden
      style={
        {
          transform: `translate3d(0, -${shift}%, 0)`,
          ["--shelf-shift"]: `-${shift}%`,
        } as CSSProperties
      }
    >
      <div className="px-shelf-ambiance" />
      <div className="px-shelf-case">
        <div className="px-shelf-post left" />
        <div className="px-shelf-post center" />
        <div className="px-shelf-post right" />

        <div className="px-shelf-rows">
          {LIBRARY.map((row, ri) => (
            <div key={ri} className="px-shelf-row">
              <div className="px-shelf-back" />
              <div className="px-shelf-books">
                {row.books.map((book, bi) => {
                  const pulling =
                    pullRow === ri && pullIndex === bi && Boolean(pullTier);
                  return (
                    <span
                      key={bi}
                      className={`px-spine mark-${book.mark}${
                        pulling ? ` pulling tier-${pullTier}` : ""
                      }`}
                      style={{
                        flexGrow: book.w,
                        height: `${book.h}%`,
                        background: book.color,
                        ["--spine-trim" as string]: book.trim,
                      }}
                    >
                      <i className="px-spine-edge" />
                      <i className="px-spine-mark" />
                    </span>
                  );
                })}
              </div>
              <div className="px-shelf-plank">
                <span className="px-shelf-lip" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="px-shelf-lamp" />
      <div className="px-fireflies">
        {FIREFLIES.map((f, i) => (
          <span
            key={i}
            className="px-firefly"
            style={
              {
                left: `${f.left}%`,
                top: `${f.top}%`,
                width: f.size,
                height: f.size,
                animationDelay: `${f.delay}s`,
                animationDuration: `${f.duration}s`,
                ["--fly-x" as string]: `${f.driftX}px`,
                ["--fly-y" as string]: `${-f.driftY}px`,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <div className="px-shelf-grain" />
    </div>
  );
}

/** Stable-ish pick of a spine for the pull animation origin. */
export function pickPullTarget(seed: number): { row: number; index: number; x: number; y: number } {
  const rand = mulberry32(seed ^ 0x9e3779b9);
  const row = Math.min(LIBRARY.length - 2, 1 + Math.floor(rand() * (LIBRARY.length - 3)));
  const index = Math.floor(rand() * LIBRARY[row].books.length);
  const x = 12 + (index / Math.max(1, LIBRARY[row].books.length - 1)) * 76;
  const y = 14 + (row / Math.max(1, LIBRARY.length - 1)) * 62;
  return { row, index, x, y };
}
