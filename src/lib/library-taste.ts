import { genresFromBook, type ClubCategory } from "@/lib/genres";
import type { BookLogStatus } from "@/lib/types";

const STATUS_WEIGHT: Record<BookLogStatus, number> = {
  FINISHED: 3,
  READING: 2.2,
  WANT_TO_READ: 1,
  DNF: 0.35,
};

export type TasteTheme = {
  label: ClubCategory;
  score: number;
  share: number;
};

export type LibraryTaste = {
  themes: TasteTheme[];
  headline: string;
  detail: string;
  ratedCount: number;
  loggedCount: number;
};

type TasteBook = {
  status: string;
  subjects?: string | null;
  stars?: number | null;
};

function ratingBoost(stars: number | null | undefined): number {
  if (!stars || stars < 1) return 0;
  if (stars >= 5) return 2.5;
  if (stars >= 4) return 1.5;
  if (stars === 3) return 0.4;
  return -0.35;
}

function buildHeadline(themes: TasteTheme[]): string {
  if (!themes.length) {
    return "Your reading taste will show up here";
  }
  if (themes.length === 1) {
    return `You’re deep into ${themes[0].label}`;
  }
  if (themes.length === 2) {
    return `You’re drawn to ${themes[0].label} and ${themes[1].label}`;
  }
  return `You’re most into ${themes[0].label}, ${themes[1].label}, and ${themes[2].label}`;
}

function buildDetail(themes: TasteTheme[], loggedCount: number): string {
  if (!themes.length) {
    return "Add a few books (or rate ones you’ve finished) and we’ll map the themes you keep coming back to.";
  }
  const top = themes[0];
  const pct = Math.round(top.share * 100);
  return `Across ${loggedCount} shelf title${loggedCount === 1 ? "" : "s"}, ${top.label} leads at about ${pct}% of your interest — weighted by what you’ve finished and rated highly.`;
}

/** Compile club genres from shelf + ratings into a simple taste profile. */
export function compileLibraryTaste(books: TasteBook[]): LibraryTaste {
  const scores = new Map<ClubCategory, number>();
  let ratedCount = 0;

  for (const book of books) {
    const status = book.status as BookLogStatus;
    const base = STATUS_WEIGHT[status] ?? 1;
    const boost = ratingBoost(book.stars);
    if (book.stars && book.stars > 0) ratedCount += 1;
    const weight = Math.max(0.35, base + boost);
    const genres = genresFromBook(book);
    if (!genres.length) continue;
    for (const genre of genres) {
      scores.set(genre, (scores.get(genre) || 0) + weight);
    }
  }

  const total = [...scores.values()].reduce((sum, n) => sum + n, 0);
  const themes = [...scores.entries()]
    .map(([label, score]) => ({
      label,
      score,
      share: total > 0 ? score / total : 0,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  return {
    themes,
    headline: buildHeadline(themes),
    detail: buildDetail(themes, books.length),
    ratedCount,
    loggedCount: books.length,
  };
}
