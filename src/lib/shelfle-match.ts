import type { BankAnswer, ShelflePromptDef } from "@/lib/shelfle-bank";
import { bibleMatchAllowed, isBareBibleAnswer } from "@/lib/shelfle-bible";
import { coversEntry, fragmentShare } from "@/lib/shelfle-coverage";

/** Single trailing words that must not contain-match a longer title alone. */
const GENERIC_TRAILERS = new Set([
  "bible",
  "book",
  "novel",
  "story",
  "tale",
  "poem",
  "poems",
  "letters",
  "diary",
  "journal",
  "gospel",
  "psalter",
  "codex",
]);

const STOP = new Set([
  "the",
  "a",
  "an",
  "of",
  "and",
  "or",
  "in",
  "on",
  "to",
  "for",
  "by",
  "at",
  "from",
  "with",
  "as",
  "into",
  "vol",
  "volume",
  "book",
  "pt",
  "part",
]);

/** Normalize free text for Shelfle matching. */
export function normalizeAnswer(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[''`´]/g, "")
    .replace(/[_/\\|,;!?()[\]{}:."“”‘’]/g, " ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

export function stripArticle(s: string): string {
  return s.replace(/^(the|a|an)\s+/, "").trim();
}

/** Drop stopwords / punctuation noise for looser compare. */
export function keyForm(s: string): string {
  return normalizeAnswer(s)
    .split(" ")
    .filter((w) => w && !STOP.has(w) && !/^\d+$/.test(w))
    .join(" ")
    .trim();
}

function stripAuthorSuffix(s: string): string {
  // "gatsby by fitzgerald" → "gatsby"
  return s.replace(/\s+by\s+.+$/i, "").trim();
}

function stripSubtitle(s: string): string {
  // Already normalized spaces; take primary clause before " or "
  const cut = s.split(/\s+or\s+/)[0];
  return cut.trim();
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = i - 1;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + cost);
      prev = tmp;
    }
  }
  return row[b.length];
}

function tokens(s: string): string[] {
  return keyForm(s).split(" ").filter(Boolean);
}

function tokenOverlap(a: string, b: string): number {
  const ta = new Set(tokens(a));
  const tb = new Set(tokens(b));
  if (!ta.size || !tb.size) return 0;
  let hit = 0;
  for (const t of ta) if (tb.has(t)) hit += 1;
  return hit / Math.max(ta.size, tb.size);
}

/** All comparable strings for a bank entry. */
export function candidatesFor(entry: BankAnswer): string[] {
  const raw = [entry.title, ...(entry.aliases || [])];
  const out = new Set<string>();

  for (const r of raw) {
    const n0 = normalizeAnswer(r);
    if (!n0) continue;
    const variants = [
      n0,
      stripArticle(n0),
      stripAuthorSuffix(n0),
      stripArticle(stripAuthorSuffix(n0)),
      stripSubtitle(n0),
      stripArticle(stripSubtitle(n0)),
      keyForm(n0),
      keyForm(stripArticle(n0)),
    ];
    for (const v of variants) {
      if (v.length >= 2) out.add(v);
    }
  }

  return [...out].filter((c) => c.length >= 2);
}

type Scored = { entry: BankAnswer; score: number; len: number };

/**
 * Match player text to a curated bank answer.
 * Prefers exact / alias hits, then containment, then fuzzy near-misses.
 */
export function matchBankAnswer(
  def: ShelflePromptDef,
  raw: string
): BankAnswer | null {
  const cleaned = stripAuthorSuffix(normalizeAnswer(raw));
  if (cleaned.length < 2) return null;
  const compact = stripArticle(cleaned);
  const key = keyForm(cleaned);
  if (!key && compact.length < 2) return null;
  // Bare “bible” must never bank-match an edition via containment / fuzzy
  if (isBareBibleAnswer(raw)) return null;

  const scored: Scored[] = [];

  for (const entry of def.answers) {
    // Player has to say enough of the title before any scoring counts
    if (!coversEntry(raw, entry)) continue;
    const cands = candidatesFor(entry);
    let bestLocal = 0;
    let bestLen = 0;

    for (const cand of cands) {
      if (!cand) continue;

      // Exact (full or article-stripped / key)
      if (
        cand === cleaned ||
        cand === compact ||
        cand === key ||
        keyForm(cand) === key
      ) {
        const s = 100 + cand.length;
        if (s > bestLocal) {
          bestLocal = s;
          bestLen = cand.length;
        }
        continue;
      }

      // Containment either way (require meaningful length)
      if (cand.length >= 4) {
        const ck = keyForm(cand);
        const trailerOnly =
          GENERIC_TRAILERS.has(compact) || GENERIC_TRAILERS.has(key);
        if (
          !trailerOnly &&
          (compact.includes(cand) ||
            cleaned.includes(cand) ||
            (ck.length >= 3 && key.length >= 3 && key.includes(ck)))
        ) {
          const s = 70 + cand.length;
          if (s > bestLocal) {
            bestLocal = s;
            bestLen = cand.length;
          }
          continue;
        }
        if (
          !trailerOnly &&
          cand.includes(compact) &&
          compact.length >= 4 &&
          compact.length / cand.length >= 0.55
        ) {
          const s = 60 + compact.length;
          if (s > bestLocal) {
            bestLocal = s;
            bestLen = cand.length;
          }
          continue;
        }
      }

      // Fuzzy: short edit distance on key forms (typos / missing letters)
      const ck = keyForm(cand);
      if (key.length >= 4 && ck.length >= 4) {
        const dist = levenshtein(key, ck);
        const maxLen = Math.max(key.length, ck.length);
        const allowed =
          maxLen <= 6 ? 2 : maxLen <= 10 ? 3 : maxLen <= 16 ? 4 : 5;
        if (dist > 0 && dist <= allowed) {
          const s = 55 - dist * 6 + Math.min(ck.length, 20);
          if (s > bestLocal) {
            bestLocal = s;
            bestLen = cand.length;
          }
          continue;
        }
      }

      // Token overlap (order-insensitive)
      if (key.length >= 6 && ck.length >= 6) {
        const overlap = tokenOverlap(key, ck);
        if (overlap >= 0.8) {
          const s = 45 + overlap * 20;
          if (s > bestLocal) {
            bestLocal = s;
            bestLen = cand.length;
          }
        }
      }
    }

    // Valid fragment (“jane” → Jane Eyre) that the string scorers missed
    if (bestLocal === 0) {
      const share = fragmentShare(raw, entry.title);
      if (share > 0) {
        bestLocal = 46 + share * 8;
        bestLen = entry.title.length;
      }
    }

    if (bestLocal > 0) {
      scored.push({ entry, score: bestLocal, len: bestLen });
    }
  }

  if (!scored.length) return null;
  scored.sort((a, b) => b.score - a.score || b.len - a.len);
  // Guard: very weak fuzzy-only hits with tiny overlap discarded
  if (scored[0].score < 45) return null;
  const best = scored[0].entry;
  if (!bibleMatchAllowed(raw, best.title)) return null;
  return best;
}
