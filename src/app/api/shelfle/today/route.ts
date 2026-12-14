import { NextResponse } from "next/server";
import {
  DAILY_PROMPT_COUNT,
  PERFECT_SCORE,
  ensureShelfleDay,
  todayUtcDate,
} from "@/lib/daily-game";

export const dynamic = "force-dynamic";

/** Public: today’s locked Shelfle (same 7 prompts for everyone). */
export async function GET() {
  try {
    const day = await ensureShelfleDay(todayUtcDate());
    return NextResponse.json({
      ok: true,
      date: day.date,
      shelfNumber: day.shelfNumber,
      promptCount: DAILY_PROMPT_COUNT,
      maxScore: PERFECT_SCORE,
      prompts: day.prompts.map((p) => ({
        index: p.index,
        id: p.id,
        text: p.text,
      })),
      created: day.created,
    });
  } catch (err) {
    console.error("[shelfle/today]", err);
    return NextResponse.json(
      { ok: false, error: "Could not load today’s Shelfle." },
      { status: 500 }
    );
  }
}
