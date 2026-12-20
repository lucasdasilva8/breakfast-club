import { NextResponse } from "next/server";
import { ensureShelfleDay, todayShelfleDate } from "@/lib/daily-game";

export const dynamic = "force-dynamic";

/**
 * Cron / keep-alive: lock today’s (or ?date=) prompt set.
 * Optional header x-shelfle-secret must match SHELFLE_CRON_SECRET when set.
 */
export async function POST(req: Request) {
  const secret = process.env.SHELFLE_CRON_SECRET;
  if (secret) {
    const got = req.headers.get("x-shelfle-secret");
    if (got !== secret) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
  }

  const url = new URL(req.url);
  const date = url.searchParams.get("date") || todayShelfleDate();
  const enrich = url.searchParams.get("enrich") === "1";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ ok: false, error: "Bad date" }, { status: 400 });
  }

  try {
    const day = await ensureShelfleDay(date, { enrich });
    return NextResponse.json({
      ok: true,
      date: day.date,
      shelfNumber: day.shelfNumber,
      promptIds: day.promptIds,
      created: day.created,
      hasBanks: Boolean(day.answerBanksJson),
      enriched: enrich,
    });
  } catch (err) {
    console.error("[shelfle/ensure]", err);
    return NextResponse.json(
      { ok: false, error: "Could not ensure day." },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  return POST(req);
}
