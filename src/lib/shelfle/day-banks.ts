/**
 * Per-day locked answer banks (Krillion-style prep, light compute).
 *
 * Build once when the day is created from curated prompt banks.
 * Optional OL enrich is off by default (cron: /api/shelfle/ensure?enrich=1).
 * Playtime matches these banks first — no heavy work on every guess.
 */
import type { BankAnswer, RarityTier, ShelflePromptDef } from "@/lib/shelfle-bank";
import { searchBooksRich, type RichSearchDoc } from "@/lib/openlibrary";
import { normalizeAnswer } from "@/lib/shelfle-match";

function tierFromPopularity(doc: RichSearchDoc): RarityTier {
  const editions = doc.edition_count || 0;
  const ratings = doc.ratings_count || 0;
  const wants = doc.want_to_read_count || 0;
  const pop = editions * 3 + ratings + wants * 0.5;
  if (pop >= 8000) return "common";
  if (pop >= 2500) return "uncommon";
  if (pop >= 800) return "rare";
  if (pop >= 200) return "epic";
  return "legendary";
}

export type LockedPromptBank = {
  promptId: string;
  text: string;
  answers: BankAnswer[];
};

export function buildLockedBanksFromDefs(
  defs: ShelflePromptDef[]
): LockedPromptBank[] {
  return defs.map((def) => ({
    promptId: def.id,
    text: def.text,
    // Snapshot curated answers (already tiered + aliased)
    answers: def.answers.map((a) => ({
      title: a.title,
      aliases: a.aliases ? [...a.aliases] : undefined,
      tier: a.tier,
    })),
  }));
}

export function parseAnswerBanks(raw: string | null | undefined): LockedPromptBank[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as LockedPromptBank[];
    if (!Array.isArray(parsed) || !parsed.length) return null;
    return parsed;
  } catch {
    return null;
  }
}

function looksLikeBookTitle(title: string): boolean {
  const t = title.trim();
  if (t.length < 2 || t.length > 120) return false;
  if (/untitled|study guide|sparknotes|workbook|edition$/i.test(t)) return false;
  return true;
}

/** Cap OL enrich so day prep stays cheap. */
const ENRICH_LIMIT = 10;
const ENRICH_TIMEOUT_MS = 1200;

async function enrichOne(
  def: ShelflePromptDef,
  existing: BankAnswer[]
): Promise<BankAnswer[]> {
  const seen = new Set(
    existing.map((a) => normalizeAnswer(a.title)).filter(Boolean)
  );
  const out = [...existing];
  try {
    // Subject-ish query from prompt text — small limit + short timeout
    const q = def.text.replace(/^Name\s+/i, "").slice(0, 80);
    const docs = await Promise.race([
      searchBooksRich(q, ENRICH_LIMIT),
      new Promise<RichSearchDoc[]>((resolve) =>
        setTimeout(() => resolve([]), ENRICH_TIMEOUT_MS)
      ),
    ]);
    for (const doc of docs) {
      const title = (doc.title || "").trim();
      if (!looksLikeBookTitle(title)) continue;
      const key = normalizeAnswer(title);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const tier: RarityTier = tierFromPopularity(doc);
      out.push({ title, tier });
      if (out.length >= existing.length + ENRICH_LIMIT) break;
    }
  } catch {
    /* keep curated only */
  }
  return out;
}

/**
 * Optional one-time enrich when locking a day (or via cron ?enrich=1).
 * Parallel per prompt, hard-capped — safe for a background job, not ideal on every page hit.
 */
export async function enrichLockedBanks(
  banks: LockedPromptBank[],
  defs: ShelflePromptDef[]
): Promise<LockedPromptBank[]> {
  const byId = new Map(defs.map((d) => [d.id, d]));
  const next = await Promise.all(
    banks.map(async (bank) => {
      const def = byId.get(bank.promptId);
      if (!def) return bank;
      const answers = await enrichOne(def, bank.answers);
      return { ...bank, answers };
    })
  );
  return next;
}

export function serializeAnswerBanks(banks: LockedPromptBank[]): string {
  return JSON.stringify(banks);
}
