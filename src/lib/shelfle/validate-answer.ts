/**
 * Shelfle answer pipeline — single entry point for “does this count?”
 *
 * Order (kept light for smooth play):
 *  1) Locked/curated bank + fuzzy autocorrect
 *  2) Open Library only on bank miss (short timeout; disable with SHELFLE_OPEN_ACCEPT=0)
 *  3) LLM only if SHELFLE_LLM_ON_SUBMIT=1 and a key/URL is set
 */
import type { ShelflePromptDef } from "@/lib/shelfle-bank";
import {
  bibleMatchAllowed,
  isBareBibleAnswer,
} from "@/lib/shelfle-bible";
import { coversEntry, isShortOfTitle } from "@/lib/shelfle-coverage";
import {
  resolveShelfleAnswer,
  type ResolvedAnswer,
} from "@/lib/shelfle-resolve";

export type ValidatedAnswer = ResolvedAnswer & {
  /** How the answer was accepted */
  judgedBy: "bank" | "autocorrect" | "openlibrary" | "llm" | "miss";
};

type LlmJudgeResult = {
  ok: boolean;
  title?: string;
  tier?: ResolvedAnswer["tier"];
  reason?: string;
};

function sourceToJudge(
  source: ResolvedAnswer["source"]
): ValidatedAnswer["judgedBy"] {
  if (source === "bank") return "bank";
  if (source === "autocorrect") return "autocorrect";
  if (source === "openlibrary") return "openlibrary";
  return "miss";
}

async function llmJudge(
  def: ShelflePromptDef,
  typed: string
): Promise<LlmJudgeResult | null> {
  // Opt-in per submit so play stays snappy unless you explicitly enable it
  if (process.env.SHELFLE_LLM_ON_SUBMIT?.trim() !== "1") return null;
  const endpoint = process.env.SHELFLE_LLM_URL?.trim();
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!endpoint && !apiKey) return null;

  const system = [
    "You judge answers for Shelfle, a book rarity quiz.",
    "Decide if the player's text names a real book that fits the prompt.",
    "If yes, return JSON: {\"ok\":true,\"title\":\"Canonical Title\",\"tier\":\"common|uncommon|rare|epic|legendary\"}.",
    "tier = how obscure the title is for a general reader (legendary = very obscure).",
    "If no, return {\"ok\":false}.",
    "No markdown, JSON only.",
  ].join(" ");

  const user = `Prompt: ${def.text}\nPlayer answer: ${typed}`;

  const signal = AbortSignal.timeout(2500);

  try {
    if (endpoint) {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: def.text, answer: typed, system }),
        signal,
      });
      if (!res.ok) return null;
      return (await res.json()) as LlmJudgeResult;
    }

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.SHELFLE_LLM_MODEL || "gpt-4o-mini",
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;
    return JSON.parse(content) as LlmJudgeResult;
  } catch {
    return null;
  }
}

const TIERS = new Set([
  "common",
  "uncommon",
  "rare",
  "epic",
  "legendary",
]);

/**
 * Validate a Shelfle answer for a locked prompt definition.
 * Prefer bank matching; remote calls are gated for speed.
 */
export async function validateShelfleAnswer(
  def: ShelflePromptDef,
  raw: string
): Promise<ValidatedAnswer | null> {
  const allowOl = process.env.SHELFLE_OPEN_ACCEPT?.trim() !== "0";
  const resolved = await resolveShelfleAnswer(def, raw, {
    openLibrary: allowOl,
  });
  if (resolved) {
    return {
      ...resolved,
      judgedBy: sourceToJudge(resolved.source),
    };
  }

  const typed = raw.trim();
  if (typed.length < 2) return null;
  // Don’t let the LLM promote bare “bible” into an edition
  if (isBareBibleAnswer(typed)) return null;
  if (isShortOfTitle(def, typed)) return null;

  const judged = await llmJudge(def, typed);
  if (
    judged?.ok &&
    judged.title &&
    judged.tier &&
    TIERS.has(judged.tier) &&
    bibleMatchAllowed(typed, judged.title) &&
    coversEntry(typed, { title: judged.title })
  ) {
    return {
      title: judged.title.trim().slice(0, 160),
      tier: judged.tier,
      source: "autocorrect",
      autocorrected: true,
      typed,
      judgedBy: "llm",
    };
  }

  return null;
}
