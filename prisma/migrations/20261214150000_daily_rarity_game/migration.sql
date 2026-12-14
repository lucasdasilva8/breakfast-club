-- CreateTable
CREATE TABLE "DailyPlay" (
    "id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "playerKey" TEXT NOT NULL,
    "displayName" TEXT NOT NULL DEFAULT 'Reader',
    "totalScore" INTEGER NOT NULL DEFAULT 0,
    "finished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyPlay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyAnswer" (
    "id" TEXT NOT NULL,
    "playId" TEXT NOT NULL,
    "promptIndex" INTEGER NOT NULL,
    "answerNorm" TEXT NOT NULL,
    "answerRaw" TEXT NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 0,
    "tier" TEXT NOT NULL DEFAULT 'common',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DailyPlay_date_totalScore_idx" ON "DailyPlay"("date", "totalScore");

-- CreateIndex
CREATE UNIQUE INDEX "DailyPlay_date_playerKey_key" ON "DailyPlay"("date", "playerKey");

-- CreateIndex
CREATE INDEX "DailyAnswer_playId_idx" ON "DailyAnswer"("playId");

-- CreateIndex
CREATE UNIQUE INDEX "DailyAnswer_playId_promptIndex_key" ON "DailyAnswer"("playId", "promptIndex");

-- AddForeignKey
ALTER TABLE "DailyAnswer" ADD CONSTRAINT "DailyAnswer_playId_fkey" FOREIGN KEY ("playId") REFERENCES "DailyPlay"("id") ON DELETE CASCADE ON UPDATE CASCADE;
