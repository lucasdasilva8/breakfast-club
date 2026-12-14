import { prisma } from "@/lib/prisma";

export const DAILY_PROMPT_COUNT = 5;

export type DailyPrompt = {
  index: number;
  text: string;
};

export type RarityTier =
  | "common"
  | "uncommon"
  | "rare"
  | "epic"
  | "legendary";

const PROMPT_BANK = [
  "Name a type of romance novel",
  "Name a fantasy creature that isn’t a dragon",
  "Name a cozy mystery setting",
  "Name a classic novel people pretend they’ve finished",
  "Name a bookish snack or drink",
  "Name a villain people secretly root for",
  "Name a chapter-title vibe (not a real title)",
  "Name a tropes-heavy romance beat",
  "Name a sci-fi planet vibe / world flavor",
  "Name a rainy-day reread genre",
  "Name a bookstore section you’d get lost in",
  "Name a fictional school or academy",
  "Name a “enemies to lovers” micro-moment",
  "Name a gothic atmosphere detail",
  "Name a found-family role in a crew",
  "Name a memoir topic that hooks you",
  "Name a thriller ticking-clock scenario",
  "Name a fairy-tale retelling angle",
  "Name a book club snack platter item",
  "Name a quiet literary fiction mood",
  "Name a YA coming-of-age setting",
  "Name a cursed object in a story",
  "Name a sidekick job / talent",
  "Name a “books about books” detail",
  "Name a heist team specialty",
  "Name a cozy cabin-in-the-woods detail",
  "Name a time-travel snag",
  "Name a magical library rule",
  "Name a pirate-novel flavor note",
  "Name a book that feels like Sunday morning",
];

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
    const idx = cursor % PROMPT_BANK.length;
    if (used.has(idx)) continue;
    used.add(idx);
    picks.push({ index: picks.length, text: PROMPT_BANK[idx] });
  }
  return picks;
}

export function normalizeAnswer(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export function tierFromShare(share: number): {
  tier: RarityTier;
  points: number;
} {
  // share = how common (0 unique-ish → 1 everyone)
  if (share <= 0.02) return { tier: "legendary", points: 1000 };
  if (share <= 0.05) return { tier: "epic", points: 700 };
  if (share <= 0.12) return { tier: "rare", points: 400 };
  if (share <= 0.28) return { tier: "uncommon", points: 200 };
  return { tier: "common", points: 80 };
}

/** Book-pun rarity titles (Krillion-style nicknames, club theme). */
export function tierLabel(tier: RarityTier): string {
  switch (tier) {
    case "legendary":
      return "Lost Folio";
    case "epic":
      return "First Edition";
    case "rare":
      return "Shelf Goblin";
    case "uncommon":
      return "Bookworm";
    default:
      return "Dog-ear";
  }
}

export function shelfNumberForDate(date: string): number {
  // Stable “daily #” from 2026-01-01
  const start = Date.UTC(2026, 0, 1);
  const parts = date.split("-").map(Number);
  const t = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  return Math.max(1, Math.floor((t - start) / 86400000) + 1);
}

export async function scoreAnswer(opts: {
  date: string;
  promptIndex: number;
  answerNorm: string;
  excludePlayId?: string;
}) {
  const plays = await prisma.dailyPlay.findMany({
    where: { date: opts.date },
    select: { id: true },
  });
  const playIds = plays.map((p) => p.id);
  if (!playIds.length) {
    return { tier: "legendary" as RarityTier, points: 1000, matchCount: 0, total: 0 };
  }

  const answers = await prisma.dailyAnswer.findMany({
    where: {
      promptIndex: opts.promptIndex,
      playId: { in: playIds },
      ...(opts.excludePlayId
        ? { playId: { not: opts.excludePlayId } }
        : {}),
    },
    select: { answerNorm: true },
  });

  const total = answers.length;
  const matchCount = answers.filter((a) => a.answerNorm === opts.answerNorm)
    .length;
  // Include this answer as +1 for share once submitted
  const share = total === 0 ? 0 : (matchCount + 1) / (total + 1);
  const scored = tierFromShare(share);
  return { ...scored, matchCount, total };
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
