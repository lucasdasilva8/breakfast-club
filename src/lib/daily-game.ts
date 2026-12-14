import { prisma } from "@/lib/prisma";
import {
  SHELFLE_PROMPTS,
  type BankAnswer,
  type RarityTier,
  type ShelflePromptDef,
} from "@/lib/shelfle-bank";

export type { RarityTier, BankAnswer };
export { SHELFLE_PROMPTS };

export const DAILY_PROMPT_COUNT = 5;

export type DailyPrompt = {
  index: number;
  id: string;
  text: string;
};

export const TIER_POINTS: Record<RarityTier, number> = {
  common: 80,
  uncommon: 200,
  rare: 400,
  epic: 700,
  legendary: 1000,
};

function hashDate(date: string): number {
  let h = 2166136261;
  for (let i = 0; i < date.length; i++) {
    h ^= date.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function todayUtcDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Deterministic 5 prompts for a calendar day. */
export function promptsForDate(date: string): DailyPrompt[] {
  const seed = hashDate(date);
  const picks: DailyPrompt[] = [];
  const used = new Set<number>();
  let cursor = seed;
  while (picks.length < DAILY_PROMPT_COUNT) {
    cursor = (cursor * 1664525 + 1013904223) >>> 0;
    const idx = cursor % SHELFLE_PROMPTS.length;
    if (used.has(idx)) continue;
    used.add(idx);
    const def = SHELFLE_PROMPTS[idx];
    picks.push({ index: picks.length, id: def.id, text: def.text });
  }
  return picks;
}

export function promptDefForDaily(
  date: string,
  promptIndex: number
): ShelflePromptDef | null {
  const daily = promptsForDate(date)[promptIndex];
  if (!daily) return null;
  return SHELFLE_PROMPTS.find((p) => p.id === daily.id) || null;
}

export function normalizeAnswer(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function stripArticle(s: string): string {
  return s.replace(/^(the|a|an)\s+/, "").trim();
}

function candidatesFor(entry: BankAnswer): string[] {
  const raw = [entry.title, ...(entry.aliases || [])];
  const out = new Set<string>();
  for (const r of raw) {
    const n = normalizeAnswer(r);
    if (!n) continue;
    out.add(n);
    out.add(stripArticle(n));
  }
  return [...out];
}

/** Match free text to a curated bank answer (canonical title + aliases). */
export function matchBankAnswer(
  def: ShelflePromptDef,
  raw: string
): BankAnswer | null {
  const norm = normalizeAnswer(raw);
  if (norm.length < 2) return null;
  const compact = stripArticle(norm);

  let best: BankAnswer | null = null;
  let bestLen = 0;

  for (const entry of def.answers) {
    for (const cand of candidatesFor(entry)) {
      if (cand === norm || cand === compact) {
        if (cand.length >= bestLen) {
          best = entry;
          bestLen = cand.length;
        }
      }
    }
  }

  if (best) return best;

  // Soft contain: answer contains a long candidate, or candidate contains answer
  for (const entry of def.answers) {
    for (const cand of candidatesFor(entry)) {
      if (cand.length < 5) continue;
      if (compact.includes(cand) || cand.includes(compact)) {
        if (cand.length >= bestLen) {
          best = entry;
          bestLen = cand.length;
        }
      }
    }
  }

  return best;
}

export function scoreMatched(tier: RarityTier): { tier: RarityTier; points: number } {
  return { tier, points: TIER_POINTS[tier] };
}

/** Book-pun rarity titles. */
export function tierLabel(tier: RarityTier | "miss"): string {
  switch (tier) {
    case "legendary":
      return "Lost Folio";
    case "epic":
      return "First Edition";
    case "rare":
      return "Shelf Goblin";
    case "uncommon":
      return "Bookworm";
    case "miss":
      return "Misshelved";
    default:
      return "Dog-ear";
  }
}

export function shelfNumberForDate(date: string): number {
  const start = Date.UTC(2026, 0, 1);
  const parts = date.split("-").map(Number);
  const t = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  return Math.max(1, Math.floor((t - start) / 86400000) + 1);
}

export type CatalogTierGroup = {
  tier: RarityTier;
  label: string;
  titles: string[];
};

export function catalogForPrompt(def: ShelflePromptDef): CatalogTierGroup[] {
  const order: RarityTier[] = [
    "legendary",
    "epic",
    "rare",
    "uncommon",
    "common",
  ];
  return order
    .map((tier) => ({
      tier,
      label: tierLabel(tier),
      titles: def.answers
        .filter((a) => a.tier === tier)
        .map((a) => a.title)
        .sort((a, b) => a.localeCompare(b)),
    }))
    .filter((g) => g.titles.length > 0);
}

export function catalogsForDate(date: string): {
  promptIndex: number;
  text: string;
  groups: CatalogTierGroup[];
}[] {
  return promptsForDate(date).map((p) => {
    const def = SHELFLE_PROMPTS.find((x) => x.id === p.id)!;
    return {
      promptIndex: p.index,
      text: p.text,
      groups: catalogForPrompt(def),
    };
  });
}

export async function getDailyLeaderboard(date: string, limit = 15) {
  return prisma.dailyPlay.findMany({
    where: { date, finished: true },
    orderBy: [{ totalScore: "desc" }, { updatedAt: "asc" }],
    take: limit,
    select: {
      id: true,
      displayName: true,
      totalScore: true,
      playerKey: true,
    },
  });
}

export async function getPlayState(date: string, playerKey: string) {
  return prisma.dailyPlay.findUnique({
    where: { date_playerKey: { date, playerKey } },
    include: {
      answers: { orderBy: { promptIndex: "asc" } },
    },
  });
}
