import { DailyGame } from "@/components/DailyGame";
import {
  ensureShelfleDay,
  getDailyScores,
  getPlayState,
  todayShelfleDate,
} from "@/lib/daily-game";

export const metadata = { title: "Shelfle" };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ k?: string }> };

export default async function DailyPage({ searchParams }: Props) {
  const date = todayShelfleDate();
  const { k } = await searchParams;

  // Lock day + scores in parallel; catalogs load lazily after finish
  const [day, scores, play] = await Promise.all([
    ensureShelfleDay(date),
    getDailyScores(date, 80),
    k ? getPlayState(date, k) : Promise.resolve(null),
  ]);

  return (
    <DailyGame
      date={date}
      shelfNumber={day.shelfNumber}
      prompts={day.prompts}
      catalogs={[]}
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
      leaderboard={scores}
    />
  );
}
