import { DailyGame } from "@/components/DailyGame";
import {
  getDailyLeaderboard,
  getPlayState,
  promptsForDate,
  todayUtcDate,
} from "@/lib/daily-game";

export const metadata = { title: "Rare Shelf · Daily" };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ k?: string }> };

export default async function DailyPage({ searchParams }: Props) {
  const date = todayUtcDate();
  const prompts = promptsForDate(date);
  const { k } = await searchParams;

  // Optional resume via ?k= for debugging; normal clients use localStorage.
  const play = k ? await getPlayState(date, k) : null;
  const leaderboard = await getDailyLeaderboard(date, 20);

  return (
    <div className="page-shell">
      <DailyGame
        date={date}
        prompts={prompts}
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
    </div>
  );
}
