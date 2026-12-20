import { prisma } from "@/lib/prisma";
import { todayShelfleDate } from "@/lib/shelfle-calendar";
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

/** Current Shelfle calendar day (America/New_York, rolls at 12:00 AM ET). */
export function todayUtcDate(): string {
  return todayShelfleDate();
}

export { todayShelfleDate } from "@/lib/shelfle-calendar";

export function shelfNumberForDate(date: string): number {
  const start = Date.UTC(2026, 11, 14);
  const parts = date.split("-").map(Number);
  const t = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  return Math.max(1, Math.floor((t - start) / 86400000) + 1);
}

export function getPromptBank(): ShelflePromptDef[] {
  return PROMPT_BANK;
}

function shiftUtcDate(date: string, deltaDays: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = Date.UTC(y, m - 1, d) + deltaDays * 86400000;
  return new Date(t).toISOString().slice(0, 10);
}

/**
 * Deterministic 7 prompt ids for a calendar day (same for everyone).
 * Avoids prompts used on the previous 2 Shelfle days so consecutive shelves feel fresh
 * (24-prompt bank otherwise repeats heavily day-to-day).
 */
export function pickPromptIdsForDate(date: string): string[] {
  return pickPromptIdsMemo(date, new Map());
}

function pickPromptIdsMemo(
  date: string,
  memo: Map<string, string[]>
): string[] {
  const cached = memo.get(date);
  if (cached) return cached;

  // Before launch, no anti-repeat history — keeps recursion bounded
  if (date < SHELFLE_EPOCH) {
    const early = pickPromptIdsRaw(date);
    memo.set(date, early);
    return early;
  }

  const banned = new Set<string>([
    ...pickPromptIdsMemo(shiftUtcDate(date, -1), memo),
    ...pickPromptIdsMemo(shiftUtcDate(date, -2), memo),
  ]);

  let picks = pickPromptIdsRaw(date, banned);
  if (picks.length < DAILY_PROMPT_COUNT) {
    const fill = pickPromptIdsRaw(date);
    const seen = new Set(picks);
    // Prefer titles that weren’t on the last two days
    for (const id of fill) {
      if (banned.has(id) || seen.has(id)) continue;
      picks.push(id);
      seen.add(id);
      if (picks.length >= DAILY_PROMPT_COUNT) break;
    }
    // Last resort if the bank is too small
    if (picks.length < DAILY_PROMPT_COUNT) {
      for (const id of fill) {
        if (seen.has(id)) continue;
        picks.push(id);
        seen.add(id);
        if (picks.length >= DAILY_PROMPT_COUNT) break;
      }
    }
  }

  picks = picks.slice(0, DAILY_PROMPT_COUNT);
  memo.set(date, picks);
  return picks;
}

/** Raw LCG pick; optional ban list skips recently used prompt ids. */
function pickPromptIdsRaw(
  date: string,
  banned?: Set<string>
): string[] {
  const seed = hashDate(`shelfle:${date}`);
  const picks: string[] = [];
  const usedIdx = new Set<number>();
  let cursor = seed;
  let guard = 0;
  while (picks.length < DAILY_PROMPT_COUNT && guard < PROMPT_BANK.length * 8) {
    guard += 1;
    cursor = (cursor * 1664525 + 1013904223) >>> 0;
    const idx = cursor % PROMPT_BANK.length;
    if (usedIdx.has(idx)) continue;
    const id = PROMPT_BANK[idx].id;
    if (banned?.has(id)) continue;
    usedIdx.add(idx);
    picks.push(id);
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

function defsForIds(ids: string[]): ShelflePromptDef[] {
  return ids
    .map((id) => PROMPT_BANK.find((p) => p.id === id))
    .filter((d): d is ShelflePromptDef => Boolean(d));
}

async function snapshotBanks(
  ids: string[],
  enrich: boolean
): Promise<string> {
  const {
    buildLockedBanksFromDefs,
    enrichLockedBanks,
    serializeAnswerBanks,
  } = await import("@/lib/shelfle/day-banks");
  const defs = defsForIds(ids);
  let banks = buildLockedBanksFromDefs(defs);
  if (enrich) {
    banks = await enrichLockedBanks(banks, defs);
  }
  return serializeAnswerBanks(banks);
}

function dayPayload(
  row: {
    date: string;
    shelfNumber: number;
    promptIds: string;
    answerBanks?: string | null;
  },
  created: boolean
) {
  const ids = JSON.parse(row.promptIds) as string[];
  return {
    date: row.date,
    shelfNumber: row.shelfNumber,
    promptIds: ids,
    prompts: promptsFromIds(ids),
    answerBanksJson: row.answerBanks ?? null,
    created,
  };
}

/**
 * Lock today’s 7 prompts + answer-bank snapshot (idempotent).
 * `enrich: true` optionally pulls a few Open Library titles (use from cron only).
 */
async function dayHasPlays(date: string): Promise<boolean> {
  const n = await prisma.dailyPlay.count({ where: { date } });
  return n > 0;
}

/** Overlap count between two prompt-id lists. */
function promptOverlap(a: string[], b: string[]): number {
  const setB = new Set(b);
  return a.filter((id) => setB.has(id)).length;
}

export async function ensureShelfleDay(
  date = todayShelfleDate(),
  opts?: { enrich?: boolean }
) {
  const enrich = Boolean(opts?.enrich);
  let existing = await prisma.shelfleDay.findUnique({ where: { date } });

  if (existing) {
    const ids = JSON.parse(existing.promptIds) as string[];

    // Re-lock only when nobody has played yet and the locked set still overlaps
    // yesterday too hard (common with the small bank before anti-repeat).
    if (!(await dayHasPlays(date))) {
      const fresh = pickPromptIdsForDate(date);
      const prev = await prisma.shelfleDay.findUnique({
        where: { date: shiftUtcDate(date, -1) },
      });
      const prevIds = prev
        ? (JSON.parse(prev.promptIds) as string[])
        : pickPromptIdsRaw(shiftUtcDate(date, -1));
      const staleOverlap = promptOverlap(ids, prevIds);
      const freshOverlap = promptOverlap(fresh, prevIds);
      const alreadyFresh =
        ids.length === fresh.length && ids.every((id, i) => id === fresh[i]);
      if (!alreadyFresh && staleOverlap >= 3 && freshOverlap < staleOverlap) {
        existing = await prisma.shelfleDay.update({
          where: { date },
          data: {
            promptIds: JSON.stringify(fresh),
            answerBanks: await snapshotBanks(fresh, enrich),
            shelfNumber: shelfNumberForDate(date),
          },
        });
      }
    }

    const lockedIds = JSON.parse(existing.promptIds) as string[];
    if (!existing.answerBanks) {
      existing = await prisma.shelfleDay.update({
        where: { date },
        data: { answerBanks: await snapshotBanks(lockedIds, enrich) },
      });
    } else if (enrich) {
      existing = await prisma.shelfleDay.update({
        where: { date },
        data: { answerBanks: await snapshotBanks(lockedIds, true) },
      });
    }
    return dayPayload(existing, false);
  }

  const promptIds = pickPromptIdsForDate(date);
  const shelfNumber = shelfNumberForDate(date);
  // Curated snapshot is CPU-only and cheap — always lock with the day
  const answerBanks = await snapshotBanks(promptIds, enrich);
  try {
    const created = await prisma.shelfleDay.create({
      data: {
        date,
        shelfNumber,
        promptIds: JSON.stringify(promptIds),
        answerBanks,
      },
    });
    return dayPayload(created, true);
  } catch {
    const raced = await prisma.shelfleDay.findUnique({ where: { date } });
    if (raced) return dayPayload(raced, false);
    throw new Error(`Could not lock Shelfle day ${date}`);
  }
}

export async function getShelfleDay(date = todayShelfleDate()) {
  return ensureShelfleDay(date);
}

export function promptDefForDaily(
  date: string,
  promptIndex: number,
  lockedIds?: string[],
  answerBanksJson?: string | null
): ShelflePromptDef | null {
  if (answerBanksJson) {
    // Lazy require-style import avoided — sync parse
    try {
      const banks = JSON.parse(answerBanksJson) as {
        promptId: string;
        text: string;
        answers: BankAnswer[];
      }[];
      const bank = banks[promptIndex];
      if (bank?.answers?.length) {
        return {
          id: bank.promptId,
          text: bank.text,
          answers: bank.answers,
        };
      }
    } catch {
      /* fall through */
    }
  }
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
  points: number;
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
    .map((tier) => {
      const seen = new Set<string>();
      const titles: string[] = [];
      for (const a of def.answers) {
        if (a.tier !== tier) continue;
        const key = normalizeAnswer(a.title);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        titles.push(a.title);
      }
      titles.sort((a, b) => a.localeCompare(b));
      return {
        tier,
        label: tierLabel(tier),
        points: TIER_POINTS[tier],
        titles,
      };
    })
    .filter((g) => g.titles.length > 0);
}

/** Prefer locked day banks so “what you could’ve said” matches what was playable. */
export function catalogsForDate(
  date: string,
  lockedIds?: string[],
  answerBanksJson?: string | null
): {
  promptIndex: number;
  text: string;
  groups: CatalogTierGroup[];
}[] {
  const prompts = lockedIds
    ? promptsFromIds(lockedIds)
    : promptsForDate(date);
  return prompts.map((p) => {
    const def =
      promptDefForDaily(date, p.index, lockedIds, answerBanksJson) ||
      PROMPT_BANK.find((x) => x.id === p.id);
    return {
      promptIndex: p.index,
      text: def?.text || p.text,
      groups: def ? catalogForPrompt(def) : [],
    };
  });
}

export type DailyScoreRow = {
  displayName: string;
  totalScore: number;
  playerKey: string;
};

/** Finished plays for today (for leaderboard + distribution). */
export async function getDailyScores(date: string, limit = 80) {
  return prisma.dailyPlay.findMany({
    where: { date, finished: true },
    orderBy: [{ totalScore: "desc" }, { updatedAt: "asc" }],
    take: limit,
    select: {
      displayName: true,
      totalScore: true,
      playerKey: true,
    },
  });
}

export async function getDailyLeaderboard(date: string, limit = 15) {
  return getDailyScores(date, limit);
}

/** Histogram buckets for today’s score field (points = meters). */
export function scoreDistribution(
  scores: number[],
  maxScore = PERFECT_SCORE,
  bucketCount = 7
) {
  const width = Math.max(1, Math.ceil(maxScore / bucketCount));
  const buckets = Array.from({ length: bucketCount }, (_, i) => {
    const min = i * width;
    const max = i === bucketCount - 1 ? maxScore : (i + 1) * width - 1;
    return { min, max, count: 0, label: `${min}` };
  });

  for (const s of scores) {
    const clamped = Math.max(0, Math.min(maxScore, s));
    const idx = Math.min(bucketCount - 1, Math.floor(clamped / width));
    buckets[idx].count += 1;
  }

  return { buckets, width, maxScore };
}

export function scorePercentile(scores: number[], yourScore: number) {
  if (!scores.length) return { beatPct: 100, rank: 1, total: 1 };
  const sorted = [...scores].sort((a, b) => b - a);
  const better = sorted.filter((s) => s > yourScore).length;
  const rank = better + 1;
  const belowOrEqual = scores.filter((s) => s <= yourScore).length;
  const beatPct = Math.round((belowOrEqual / scores.length) * 100);
  return { beatPct, rank, total: scores.length };
}

function normalPdf(x: number, mean: number, sd: number) {
  const z = (x - mean) / sd;
  return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
}

/**
 * Smooth bell curve for the day’s score field (Krillion-style).
 * Fits a normal to today’s finishes; falls back to a soft prior when thin data.
 */
export function bellCurveFromScores(
  scores: number[],
  maxScore = PERFECT_SCORE,
  steps = 64
) {
  const n = scores.length;
  let mean = maxScore * 0.38;
  let sd = maxScore * 0.16;
  if (n >= 2) {
    mean = scores.reduce((a, b) => a + b, 0) / n;
    const variance =
      scores.reduce((a, s) => a + (s - mean) ** 2, 0) / Math.max(1, n - 1);
    sd = Math.max(maxScore * 0.07, Math.sqrt(variance) || maxScore * 0.14);
  } else if (n === 1) {
    mean = scores[0];
    sd = maxScore * 0.13;
  }

  const pts: { x: number; y: number }[] = [];
  let peak = 0;
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * maxScore;
    const y = normalPdf(x, mean, sd);
    peak = Math.max(peak, y);
    pts.push({ x, y });
  }

  const vbW = maxScore;
  const vbH = 120;
  const padTop = 12;
  const padBot = 18;
  const usable = vbH - padTop - padBot;
  const line = pts
    .map((p, i) => {
      const px = p.x;
      const py = padTop + usable * (1 - (peak ? p.y / peak : 0));
      return `${i === 0 ? "M" : "L"}${px.toFixed(1)} ${py.toFixed(1)}`;
    })
    .join(" ");
  const area = `${line} L${vbW} ${vbH - padBot} L0 ${vbH - padBot} Z`;

  return { pts, peak, mean, sd, maxScore, vbW, vbH, line, area, padBot };
}

export async function getPlayState(date: string, playerKey: string) {
  return prisma.dailyPlay.findUnique({
    where: { date_playerKey: { date, playerKey } },
    include: {
      answers: { orderBy: { promptIndex: "asc" } },
    },
  });
}
