import { prisma } from "@/lib/prisma";
import {
  SHELFLE_PROMPTS,
  type BankAnswer,
  type RarityTier,
  type ShelflePromptDef,
} from "@/lib/shelfle-bank";
import { mergePromptBank } from "@/lib/shelfle-extra";
import {
  matchBankAnswer as matchBankAnswerCore,
  normalizeAnswer as normalizeAnswerCore,
} from "@/lib/shelfle-match";

export type { RarityTier, BankAnswer };
export { SHELFLE_PROMPTS };
export const normalizeAnswer = normalizeAnswerCore;
export function matchBankAnswer(
  def: ShelflePromptDef,
  raw: string
): BankAnswer | null {
  return matchBankAnswerCore(def, raw);
}

export const DAILY_PROMPT_COUNT = 7;

/** Points / meters for a Lost Folio (best rarity). Same every prompt. */
export const MAX_ANSWER_POINTS = 100;

/** Best possible day (7× Lost Folio). Not a hard cap on display — just the ceiling. */
export const PERFECT_SCORE = DAILY_PROMPT_COUNT * MAX_ANSWER_POINTS;

/** Day 1 = 2026-12-14 (Shelfle launch). */
export const SHELFLE_EPOCH = "2026-12-14";

const PROMPT_BANK = mergePromptBank(SHELFLE_PROMPTS);

/**
 * Flat points (and climb meters) per rarity — identical on every prompt.
 * Lost Folio = 100; lower rarities step down consistently.
 */
export const TIER_POINTS: Record<RarityTier, number> = {
  legendary: 100,
  epic: 70,
  rare: 45,
  uncommon: 25,
  common: 12,
};

export type DailyPrompt = {
  index: number;
  id: string;
  text: string;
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

export function shelfNumberForDate(date: string): number {
  const start = Date.UTC(2026, 11, 14);
  const parts = date.split("-").map(Number);
  const t = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  return Math.max(1, Math.floor((t - start) / 86400000) + 1);
}

export function getPromptBank(): ShelflePromptDef[] {
  return PROMPT_BANK;
}

/** Deterministic 7 prompt ids for a calendar day (same for everyone). */
export function pickPromptIdsForDate(date: string): string[] {
  const seed = hashDate(`shelfle:${date}`);
  const picks: string[] = [];
  const used = new Set<number>();
  let cursor = seed;
  while (picks.length < DAILY_PROMPT_COUNT) {
    cursor = (cursor * 1664525 + 1013904223) >>> 0;
    const idx = cursor % PROMPT_BANK.length;
    if (used.has(idx)) continue;
    used.add(idx);
    picks.push(PROMPT_BANK[idx].id);
  }
  return picks;
}

export function promptsFromIds(ids: string[]): DailyPrompt[] {
  return ids.map((id, index) => {
    const def = PROMPT_BANK.find((p) => p.id === id);
    return {
      index,
      id,
      text: def?.text || "Name a book.",
    };
  });
}

/** Prefer locked DB day; fall back to deterministic pick. */
export function promptsForDate(date: string): DailyPrompt[] {
  return promptsFromIds(pickPromptIdsForDate(date));
}

export async function ensureShelfleDay(date = todayUtcDate()) {
  const existing = await prisma.shelfleDay.findUnique({ where: { date } });
  if (existing) {
    const ids = JSON.parse(existing.promptIds) as string[];
    return {
      date: existing.date,
      shelfNumber: existing.shelfNumber,
      promptIds: ids,
      prompts: promptsFromIds(ids),
      created: false,
    };
  }

  const promptIds = pickPromptIdsForDate(date);
  const shelfNumber = shelfNumberForDate(date);
  const created = await prisma.shelfleDay.create({
    data: {
      date,
      shelfNumber,
      promptIds: JSON.stringify(promptIds),
    },
  });
  return {
    date: created.date,
    shelfNumber: created.shelfNumber,
    promptIds,
    prompts: promptsFromIds(promptIds),
    created: true,
  };
}

export async function getShelfleDay(date = todayUtcDate()) {
  return ensureShelfleDay(date);
}

export function promptDefForDaily(
  date: string,
  promptIndex: number,
  lockedIds?: string[]
): ShelflePromptDef | null {
  const ids = lockedIds || pickPromptIdsForDate(date);
  const id = ids[promptIndex];
  if (!id) return null;
  return PROMPT_BANK.find((p) => p.id === id) || null;
}

/** Points for a rarity tier (same every prompt). */
export function pointsForTier(tier: RarityTier, _promptIndex?: number): number {
  return TIER_POINTS[tier] ?? 0;
}

export function scoreMatched(
  tier: RarityTier,
  _promptIndex?: number
): { tier: RarityTier; points: number } {
  return { tier, points: pointsForTier(tier) };
}

/** Climb meters for a tier — same scale as points. */
export function metersForTier(tier: string): number {
  if (tier === "miss") return 0;
  return TIER_POINTS[tier as RarityTier] ?? 0;
}

/** Climb intensity 0–1 for motion (miss = 0). */
export function climbIntensity(tier: string): number {
  switch (tier) {
    case "legendary":
      return 1;
    case "epic":
      return 0.82;
    case "rare":
      return 0.62;
    case "uncommon":
      return 0.4;
    case "common":
      return 0.22;
    default:
      return 0;
  }
}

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

export function catalogsForDate(
  date: string,
  lockedIds?: string[]
): {
  promptIndex: number;
  text: string;
  groups: CatalogTierGroup[];
}[] {
  const prompts = lockedIds
    ? promptsFromIds(lockedIds)
    : promptsForDate(date);
  return prompts.map((p) => {
    const def = PROMPT_BANK.find((x) => x.id === p.id)!;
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
