/**
 * “Did the player say enough of the title?” — applied to every accept path.
 *
 * Leading The/A/An is ignored.
 *  - 1–2 word titles: one distinctive word is enough (“jane” → Jane Eyre).
 *  - 3+ word titles: 2+ meaningful words covering at least half of them.
 *  - Aliases (the commonly known names) pass, unless an alias is only the
 *    first word of a longer title.
 */
import type { BankAnswer, ShelflePromptDef } from "@/lib/shelfle-bank";
import {
  levenshtein,
  normalizeAnswer,
  stripArticle,
} from "@/lib/shelfle-match";

/** Words that don’t count toward “how much of the title”. */
const SKIP = new Set([
  "the", "a", "an", "of", "and", "or", "in", "on", "to", "for", "by", "at",
  "from", "with", "as", "into", "is", "are", "i", "its", "vol", "volume", "pt",
  "le", "la", "les",
]);

/** Too common to identify a book on their own. */
const GENERIC = new Set([
  "great", "little", "big", "small", "old", "new", "good", "bad", "long",
  "short", "first", "last", "young", "wild", "secret", "true", "open", "one",
  "two", "three", "color", "colour", "red", "blue", "green", "white", "black",
  "yellow", "brown", "purple", "gold", "golden", "silver", "pink", "grey",
  "gray", "orange", "scarlet", "violet", "man", "men", "woman", "women",
  "girl", "boy", "lady", "king", "queen", "life", "love", "death", "dead",
  "time", "day", "night", "summer", "winter", "house", "home", "city", "island",
  "world", "sea", "war", "peace", "animal", "between", "book", "books",
  "story", "tale", "tales", "diary", "journal", "journals", "letters", "novel",
  "poems", "library", "press", "society", "manuscript", "codex", "bible",
  "gospel", "gospels", "psalm", "american", "english", "french", "japanese",
]);

type Entry = Pick<BankAnswer, "title" | "aliases">;

function wordsOf(s: string): string[] {
  return stripArticle(normalizeAnswer(s)).split(" ").filter(Boolean);
}

function coreOf(words: string[]): string[] {
  const kept = words.filter((w) => !SKIP.has(w));
  return kept.length ? kept : words;
}

function isDistinctive(word: string): boolean {
  return word.length >= 3 && !/^\d+$/.test(word) && !GENERIC.has(word);
}

/** Same word, allowing a typo or two on longer words. */
function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 4) return false;
  // Two typos only on long words that start the same (not “catcher”/“butcher”)
  const allowed = Math.max(a.length, b.length) >= 7 && a[0] === b[0] ? 2 : 1;
  return levenshtein(a, b) <= allowed;
}

/** Whole phrase typed with typos or odd spacing — never a missing word. */
function nearlySame(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 2) return false;
  // A clipped title (“story” for “Story of O”) isn’t a typo
  if (b.startsWith(a) || b.endsWith(a)) return false;
  const len = Math.max(a.length, b.length);
  const allowed = len <= 4 ? 0 : len <= 7 ? 1 : len <= 12 ? 2 : 3;
  return levenshtein(a, b) <= allowed;
}

/** Every typed word belongs to the title (a fragment, not a different book). */
function isFragment(typedCore: string[], titleCore: string[]): boolean {
  return typedCore.every((t) => titleCore.some((w) => sameWord(t, w)));
}

function coversPhrase(typed: string[], title: string[]): boolean {
  if (!title.length) return false;
  if (nearlySame(typed.join(""), title.join(""))) return true;
  const titleCore = coreOf(title);
  const typedCore = coreOf(typed);
  // Each typed word counts once (“point” isn’t two words of Point Counter Point)
  const unused = [...typedCore];
  const matched = titleCore.filter((w) => {
    const i = unused.findIndex((t) => sameWord(t, w));
    if (i < 0) return false;
    unused.splice(i, 1);
    return true;
  });
  if (!matched.length) return false;
  // Whole title present; extra words (series subtitles, author) are fine
  if (matched.length === titleCore.length) return true;
  if (!isFragment(typedCore, titleCore)) return false;
  if (title.length <= 2) return matched.some(isDistinctive);
  return matched.length >= Math.max(2, Math.ceil(titleCore.length / 2));
}

/** Full title, plus the part before a subtitle when it stands on its own. */
function titleForms(title: string): string[] {
  const bare = title.replace(/\([^)]*\)/g, " ").trim();
  const main = bare.split(/:\s|;\s|\s[–—-]\s/)[0]!.trim();
  if (!main || main === bare) return [bare];
  const words = wordsOf(main);
  return words.length >= 2 || isDistinctive(words[0] || "")
    ? [bare, main]
    : [bare];
}

function aliasCovers(typed: string[], alias: string, title: string[]): boolean {
  const words = wordsOf(alias);
  if (!words.length) return false;
  if (words.length === 1) {
    const [only] = words as [string];
    if (!isDistinctive(only)) return false;
    // “catcher” is not a name for The Catcher in the Rye
    if (title.length >= 3 && only === coreOf(title)[0]) return false;
  }
  if (nearlySame(typed.join(""), words.join(""))) return true;
  return coreOf(words).every((w) => typed.some((t) => sameWord(t, w)));
}

export function coversEntry(typed: string, entry: Entry): boolean {
  const words = wordsOf(typed);
  if (!words.length) return false;
  if (titleForms(entry.title).some((f) => coversPhrase(words, wordsOf(f)))) {
    return true;
  }
  const title = wordsOf(entry.title);
  return (entry.aliases || []).some((a) => aliasCovers(words, a, title));
}

/**
 * Share of the title’s meaningful words in a fragment answer
 * (0 when the player typed anything that isn’t part of the title).
 */
export function fragmentShare(typed: string, title: string): number {
  const typedCore = coreOf(wordsOf(typed));
  const titleCore = coreOf(wordsOf(title));
  if (!typedCore.length || !titleCore.length) return 0;
  if (!isFragment(typedCore, titleCore)) return 0;
  return Math.min(1, typedCore.length / titleCore.length);
}

/** True when the answer is just the start / a piece of a banked title. */
export function isShortOfTitle(def: ShelflePromptDef, raw: string): boolean {
  const typedCore = coreOf(wordsOf(raw));
  if (!typedCore.length) return false;
  return def.answers.some((entry) => {
    const titleCore = coreOf(wordsOf(entry.title));
    if (typedCore.length >= titleCore.length) return false;
    if (!isFragment(typedCore, titleCore)) return false;
    // A lone word only counts as “short” when it’s the opening word
    if (typedCore.length === 1 && !sameWord(typedCore[0]!, titleCore[0]!)) {
      return false;
    }
    return !coversEntry(raw, entry);
  });
}
