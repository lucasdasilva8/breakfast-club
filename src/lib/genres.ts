/** Map Open Library subjects → friendly club categories. */

export const CLUB_CATEGORIES = [
  "Romance",
  "Slice of Life",
  "Action",
  "Fantasy",
  "Sci-Fi",
  "Mystery",
  "Horror",
  "Comedy",
  "YA",
  "Nonfiction",
  "Literary",
  "Historical",
] as const;

export type ClubCategory = (typeof CLUB_CATEGORIES)[number];

const RULES: { label: ClubCategory; match: RegExp }[] = [
  { label: "Romance", match: /\bromance\b|love stor|erotic fiction|dating/i },
  {
    label: "Slice of Life",
    match: /slice of life|domestic fiction|everyday life|family life|manners|coming of age/i,
  },
  {
    label: "Action",
    match: /\baction\b|adventure|war stor|thriller|suspense|espionage|martial/i,
  },
  { label: "Fantasy", match: /fantasy|magic|dragons|fairy tale|mythical/i },
  {
    label: "Sci-Fi",
    match: /science fiction|sci-?fi|dystop|space opera|cyberpunk|time travel/i,
  },
  { label: "Mystery", match: /mystery|detective|crime fiction|noir|whodunit/i },
  { label: "Horror", match: /horror|ghost stor|supernatural|gothic fiction|vampires/i },
  { label: "Comedy", match: /humou?r|comedy|satire|comic novel/i },
  { label: "YA", match: /young adult|juvenile fiction|teen fiction|ya fiction/i },
  {
    label: "Nonfiction",
    match: /biography|autobiography|memoir|history|essay|nonfiction|self-help|politics/i,
  },
  { label: "Literary", match: /literary fiction|classic literature|modern classic/i },
  { label: "Historical", match: /historical fiction|period fiction/i },
];

export function parseSubjects(raw: string | string[] | null | undefined): string[] {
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

export function categorizeSubjects(
  subjects: string[],
  limit = 4
): string[] {
  const found: string[] = [];
  for (const rule of RULES) {
    if (subjects.some((s) => rule.match.test(s))) {
      found.push(rule.label);
      if (found.length >= limit) break;
    }
  }
  if (found.length) return found;

  // Fallback: tidy first few subjects that look like genres
  return subjects
    .filter((s) => s.length > 2 && s.length < 28 && !/\d{4}/.test(s))
    .slice(0, Math.min(3, limit))
    .map((s) => s.replace(/\bfiction\b/i, "").trim())
    .filter(Boolean);
}

export function genresFromBook(book: {
  subjects?: string | null;
}): string[] {
  return categorizeSubjects(parseSubjects(book.subjects));
}

export function shortSummary(text: string | null | undefined, max = 280): string {
  if (!text) return "";
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= max) return cleaned;
  const cut = cleaned.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 120 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}
