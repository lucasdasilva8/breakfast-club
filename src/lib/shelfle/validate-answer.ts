/**
 * Shelfle answer pipeline — single entry point for “does this count?”
 *
 * Order:
 *  1) Curated bank + fuzzy autocorrect + Open Library (resolveShelfleAnswer)
 *  2) Optional LLM judge when deterministic paths miss (SHELFLE_LLM_URL or OPENAI_API_KEY)
 *
 * Keep game UI / actions calling this module only — not openlibrary/bank directly.
 */
import type { ShelflePromptDef } from "@/lib/shelfle-bank";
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
 * Prefer deterministic matching; LLM is an optional safety net.
 */
export async function validateShelfleAnswer(
  def: ShelflePromptDef,
  raw: string
): Promise<ValidatedAnswer | null> {
  const resolved = await resolveShelfleAnswer(def, raw);
  if (resolved) {
    return {
      ...resolved,
      judgedBy: sourceToJudge(resolved.source),
    };
  }

  const typed = raw.trim();
  if (typed.length < 2) return null;

  const judged = await llmJudge(def, typed);
  if (
    judged?.ok &&
    judged.title &&
    judged.tier &&
    TIERS.has(judged.tier)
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
