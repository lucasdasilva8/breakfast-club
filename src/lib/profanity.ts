/**
 * Lightweight display-name / nickname filter.
 * Blocks common slurs and explicit terms; not a full language model.
 */

const BLOCKED = [
  "asshole",
  "assholes",
  "bastard",
  "bitch",
  "bitches",
  "bollocks",
  "bullshit",
  "cock",
  "cocks",
  "cunt",
  "cunts",
  "dick",
  "dicks",
  "dickhead",
  "fag",
  "faggot",
  "fags",
  "fuck",
  "fucker",
  "fuckers",
  "fucking",
  "fucks",
  "motherfucker",
  "nigger",
  "nigga",
  "niggas",
  "piss",
  "pussy",
  "retard",
  "retarded",
  "shit",
  "shits",
  "slut",
  "sluts",
  "twat",
  "wanker",
  "whore",
];

/** Collapse leetspeak / separators so "f.u.c.k" / "sh1t" still match. */
function normalizeForFilter(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[@$]/g, "a")
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s")
    .replace(/7/g, "t")
    .replace(/8/g, "b")
    .replace(/[^a-z0-9]+/g, "");
}

export function containsBlockedLanguage(raw: string): boolean {
  const compact = normalizeForFilter(raw);
  if (!compact) return false;
  return BLOCKED.some((word) => compact.includes(word));
}

export type NameCheck =
  | { ok: true; value: string }
  | { ok: false; message: string };

/** Sanitize + profanity-check a public display name / Shelfle nickname. */
export function cleanPublicName(
  raw: string | undefined | null,
  max = 24,
  fallback = "Reader"
): NameCheck {
  const cleaned = (raw || "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

  if (!cleaned) {
    return { ok: true, value: fallback };
  }
  if (containsBlockedLanguage(cleaned)) {
    return {
      ok: false,
      message: "Please choose a different name — that one isn’t allowed.",
    };
  }
  return { ok: true, value: cleaned };
}
