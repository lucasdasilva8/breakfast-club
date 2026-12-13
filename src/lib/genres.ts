/** Map Open Library subjects → a curated club genre list only. */

export const CLUB_CATEGORIES = [
  "Literary Fiction",
  "Historical Fiction",
  "Classics",
  "Romance",
  "Fantasy",
  "Sci-Fi",
  "Mystery",
  "Thriller",
  "Horror",
  "YA",
  "Nonfiction",
  "Memoir",
  "Comedy",
  "Adventure",
] as const;

export type ClubCategory = (typeof CLUB_CATEGORIES)[number];

/** Prefer specific genres before broad ones. */
const RULES: { label: ClubCategory; match: RegExp }[] = [
  {
    label: "Memoir",
    match: /\bmemoir\b|autobiograph|\bbiography\b|personal narrative/i,
  },
  {
    label: "Romance",
    match: /\bromance\b|love stor|romantic fiction|meet-?cute|regency romance/i,
  },
  {
    label: "Historical Fiction",
    match: /historical fiction|period fiction|regency fiction|victorian fiction/i,
  },
  {
    label: "Classics",
    match:
      /\bclassics?\b|classic literature|english literature|american literature|canonical/i,
  },
  {
    label: "Literary Fiction",
    match: /literary fiction|literary|general fiction|contemporary fiction/i,
  },
  {
    label: "Sci-Fi",
    match:
      /science fiction|sci-?fi|dystop|space opera|cyberpunk|time travel|speculative fiction/i,
  },
  {
    label: "Fantasy",
    match: /\bfantasy\b|magic|dragons|fairy tale|epic fantasy|witchcraft/i,
  },
  {
    label: "Mystery",
    match: /\bmystery\b|detective|crime fiction|whodunit|noir fiction/i,
  },
  {
    label: "Thriller",
    match: /\bthriller\b|suspense|espionage|psychological thriller/i,
  },
  {
    label: "Horror",
    match: /\bhorror\b|ghost stor|gothic fiction|vampires|supernatural fiction/i,
  },
  {
    label: "YA",
    match: /young adult|juvenile fiction|teen fiction|\bya\b|children'?s fiction/i,
  },
  {
    label: "Comedy",
    match: /\bhumou?r\b|\bcomedy\b|\bsatire\b|comic novel|funny/i,
  },
  {
    label: "Adventure",
    match: /\badventure\b|action and adventure|quest fiction|sea stor/i,
  },
  {
    label: "Nonfiction",
    match:
      /\bnonfiction\b|non-fiction|essay|history|politics|self-help|science\b|philosophy/i,
  },
];

export function parseSubjects(
  raw: string | string[] | null | undefined
): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean).map(String);
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter(Boolean).map(String);
  } catch {
    /* plain comma list */
  }
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Only return curated genres. Never fall back to raw Open Library subjects
 * (those create noisy mislabels like "Astronomy" or "Jewelry").
 */
export function categorizeSubjects(
  subjects: string[],
  limit = 3
): ClubCategory[] {
  const found: ClubCategory[] = [];
  for (const rule of RULES) {
    if (subjects.some((s) => rule.match.test(s))) {
      if (!found.includes(rule.label)) found.push(rule.label);
      if (found.length >= limit) break;
    }
  }
  return found;
}

export function genresFromBook(book: {
  subjects?: string | null;
}): ClubCategory[] {
  return categorizeSubjects(parseSubjects(book.subjects));
}
