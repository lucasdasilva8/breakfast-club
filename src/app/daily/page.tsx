import { DailyGame } from "@/components/DailyGame";
import {
  catalogsForDate,
  ensureShelfleDay,
  getDailyLeaderboard,
  getPlayState,
  todayUtcDate,
} from "@/lib/daily-game";

export const metadata = { title: "Shelfle" };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ k?: string }> };

export default async function DailyPage({ searchParams }: Props) {
  const date = todayUtcDate();
  const day = await ensureShelfleDay(date);
  const { k } = await searchParams;
  const play = k ? await getPlayState(date, k) : null;
  const leaderboard = await getDailyLeaderboard(date, 20);
  const catalogs = catalogsForDate(date, day.promptIds);

  return (
    <DailyGame
      date={date}
      shelfNumber={day.shelfNumber}
      prompts={day.prompts}
      catalogs={catalogs}
      initialAnswers={
        play?.answers.map((a) => ({
          promptIndex: a.promptIndex,
          answerRaw: a.answerRaw,
          points: a.points,
          tier: a.tier,
        })) || []
      }
      initialScore={play?.totalScore || 0}
      initialFinished={Boolean(play?.finished)}
      leaderboard={leaderboard}
    />
  );
}
