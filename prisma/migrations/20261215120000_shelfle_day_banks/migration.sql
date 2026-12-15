-- Pre-aggregated answer banks locked with each Shelfle day (fast play matching).
ALTER TABLE "ShelfleDay" ADD COLUMN IF NOT EXISTS "answerBanks" TEXT;
