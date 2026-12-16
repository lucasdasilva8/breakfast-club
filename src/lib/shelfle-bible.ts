import {
  keyForm,
  normalizeAnswer,
  stripArticle,
} from "@/lib/shelfle-match";

/** Bare labels that should never auto-accept as a book. */
const BARE_BIBLE =
  /^(the\s+)?(holy\s+)?(sacred\s+)?bible$/i;

/** Edition / witness markers that make a Bible answer specific enough. */
const BIBLE_EDITION =
  /\b(gutenberg|42[\s-]?line|winchester|king\s*james|authorized|kjv|niv|nrsv|esv|nasb|vulgate|septuagint|lxx|geneva|douay|rheims|codex|sassoon|sinaiticus|vaticanus|alejandro|dead\s+sea|hebrew\s+bible|latin\s+bible|polyglot|coverdale|tyndale|wycliffe|revised\s+standard|american\s+standard)\b/i;

/**
 * True when the player only named “the Bible” (or similar) with no edition.
 * Those must not autocorrect / OL-accept into Gutenberg etc.
 */
export function isBareBibleAnswer(raw: string): boolean {
  const n = stripArticle(normalizeAnswer(raw));
  if (!n) return false;
  if (BARE_BIBLE.test(n)) return true;
  // Single-token “bible” after keying
  return keyForm(n) === "bible";
}

export function titleLooksLikeBible(title: string): boolean {
  return /\bbible\b/i.test(normalizeAnswer(title));
}

/**
 * Bible-family matches require a specific copy/edition in what the player typed.
 * Exact curated titles like “Gutenberg Bible” still work when named.
 */
export function bibleMatchAllowed(typed: string, matchedTitle: string): boolean {
  if (!titleLooksLikeBible(matchedTitle) && !titleLooksLikeBible(typed)) {
    return true;
  }
  if (isBareBibleAnswer(typed)) return false;
  const t = normalizeAnswer(typed);
  if (BIBLE_EDITION.test(t)) return true;
  // Close full-title phrasing with 2+ content words (e.g. “winchestr bible”)
  const words = keyForm(t).split(" ").filter(Boolean);
  return words.length >= 2 && words.some((w) => w !== "bible" && w !== "holy");
}
