"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { loadDailyPlay, submitDailyAnswer } from "@/lib/actions";
import type { DailyPrompt } from "@/lib/daily-game";

type PriorAnswer = {
  promptIndex: number;
  answerRaw: string;
  points: number;
  tier: string;
};

type Props = {
  date: string;
  shelfNumber: number;
  prompts: DailyPrompt[];
  initialAnswers: PriorAnswer[];
  initialScore: number;
  initialFinished: boolean;
  leaderboard: { displayName: string; totalScore: number; playerKey: string }[];
};

const PLAYER_KEY = "bc-daily-player";
const DISPLAY_KEY = "bc-daily-name";
const STREAK_KEY = "bc-shelfle-streak";
const LAST_DAY_KEY = "bc-shelfle-last-day";

function ensurePlayerKey(): string {
  try {
    const existing = localStorage.getItem(PLAYER_KEY);
    if (existing && existing.length >= 8) return existing;
    const next =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID().replace(/-/g, "")
        : `p${Date.now()}${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(PLAYER_KEY, next);
    return next;
  } catch {
    return `p${Date.now()}`;
  }
}

function updateStreak(date: string, finished: boolean): number {
  try {
    const last = localStorage.getItem(LAST_DAY_KEY);
    let streak = Number(localStorage.getItem(STREAK_KEY) || "0");
    if (!finished) return streak;
    if (last === date) return streak;
    const yesterday = new Date(`${date}T12:00:00Z`);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const y = yesterday.toISOString().slice(0, 10);
    streak = last === y ? streak + 1 : 1;
    localStorage.setItem(STREAK_KEY, String(streak));
    localStorage.setItem(LAST_DAY_KEY, date);
    return streak;
  } catch {
    return 0;
  }
}

export function DailyGame({
  date,
  shelfNumber,
  prompts,
  initialAnswers,
  initialScore,
  initialFinished,
  leaderboard,
}: Props) {
  const [phase, setPhase] = useState<"splash" | "play" | "how">(
    initialFinished || initialAnswers.length ? "play" : "splash"
  );
  const [playerKey, setPlayerKey] = useState("");
  const [displayName, setDisplayName] = useState("Reader");
  const [answers, setAnswers] = useState(initialAnswers);
  const [score, setScore] = useState(initialScore);
  const [finished, setFinished] = useState(initialFinished);
  const [draft, setDraft] = useState("");
  const [streak, setStreak] = useState(0);
  const [burst, setBurst] = useState<{
    tier: string;
    label: string;
    points: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [climb, setClimb] = useState(0);

  useEffect(() => {
    const key = ensurePlayerKey();
    setPlayerKey(key);
    try {
      const saved = localStorage.getItem(DISPLAY_KEY);
      if (saved) setDisplayName(saved);
      setStreak(Number(localStorage.getItem(STREAK_KEY) || "0"));
    } catch {
      /* ignore */
    }
    let cancelled = false;
    loadDailyPlay(key).then((state) => {
      if (cancelled) return;
      if (state.answers.length) {
        setAnswers(state.answers);
        setPhase("play");
      }
      if (state.totalScore) setScore(state.totalScore);
      if (state.finished) {
        setFinished(true);
        setPhase("play");
        setStreak(updateStreak(date, true));
      }
      if (state.displayName) setDisplayName(state.displayName);
      setClimb(Math.min(100, (state.answers.length / prompts.length) * 100));
    });
    return () => {
      cancelled = true;
    };
  }, [date, prompts.length]);

  const step = answers.length;
  const current = prompts[step];
  const progress = useMemo(
    () => Math.round((answers.length / prompts.length) * 100),
    [answers.length, prompts.length]
  );

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!playerKey || pending || finished || !current) return;
    setError(null);
    const fd = new FormData();
    fd.set("playerKey", playerKey);
    fd.set("displayName", displayName);
    fd.set("promptIndex", String(current.index));
    fd.set("answer", draft);
    startTransition(async () => {
      const result = await submitDailyAnswer(fd);
      if (!result.ok) {
        setError(result.message || "Couldn’t save that.");
        return;
      }
      const nextAnswers = [
        ...answers,
        {
          promptIndex: current.index,
          answerRaw: draft.trim(),
          points: result.points || 0,
          tier: result.tier || "common",
        },
      ];
      setAnswers(nextAnswers);
      setScore(result.totalScore || 0);
      setFinished(Boolean(result.finished));
      setClimb(Math.min(100, (nextAnswers.length / prompts.length) * 100));
      setBurst({
        tier: result.tier || "common",
        label: result.tierLabel || "Dog-ear",
        points: result.points || 0,
      });
      setDraft("");
      window.setTimeout(() => setBurst(null), 1700);
      if (result.finished) setStreak(updateStreak(date, true));
      try {
        localStorage.setItem(DISPLAY_KEY, displayName.slice(0, 24));
      } catch {
        /* ignore */
      }
    });
  }

  return (
    <div className={`shelfle-stage phase-${phase}`}>
      <div className="shelfle-sky" aria-hidden>
        <span className="shelfle-float f1" />
        <span className="shelfle-float f2" />
        <span className="shelfle-float f3" />
        <span className="shelfle-float f4" />
        <span className="shelfle-float f5" />
        <span className="shelfle-page p1" />
        <span className="shelfle-page p2" />
        <span className="shelfle-page p3" />
      </div>

      <div className="shelfle-shelf-line" aria-hidden>
        <div className="shelfle-stack" style={{ height: `${18 + climb * 0.55}%` }}>
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>

      {phase === "splash" ? (
        <section className="shelfle-splash">
          <p className="shelfle-kicker">THE DAILY STACK</p>
          <h1 className="shelfle-title">
            <span>S</span>
            <span>H</span>
            <span>E</span>
            <span>L</span>
            <span>F</span>
            <span>L</span>
            <span>E</span>
          </h1>
          <p className="shelfle-tag">
            5 prompts · rarer answers climb higher
          </p>
          <button
            type="button"
            className="shelfle-begin"
            onClick={() => setPhase("play")}
          >
            ▲ OPEN THE SHELF ▲
          </button>
          <button
            type="button"
            className="shelfle-how-link"
            onClick={() => setPhase("how")}
          >
            How to play
          </button>
          <div className="shelfle-footbar">
            <span>SHELF #{shelfNumber}</span>
            <span>STREAK {streak}</span>
            <Link href="/">Breakfast Club</Link>
          </div>
        </section>
      ) : null}

      {phase === "how" ? (
        <section className="shelfle-how">
          <h2>How to play</h2>
          <ol>
            <li>Answer five bookish prompts.</li>
            <li>Niche answers score more.</li>
            <li>Climb the shelf. Beat today’s board.</li>
          </ol>
          <div className="shelfle-tiers-legend">
            <span className="tier-common">Dog-ear</span>
            <span className="tier-uncommon">Bookworm</span>
            <span className="tier-rare">Shelf Goblin</span>
            <span className="tier-epic">First Edition</span>
            <span className="tier-legendary">Lost Folio</span>
          </div>
          <button
            type="button"
            className="shelfle-begin"
            onClick={() => setPhase("play")}
          >
            Got it — play
          </button>
        </section>
      ) : null}

      {phase === "play" ? (
        <section className="shelfle-play">
          <header className="shelfle-play-top">
            <div>
              <p className="shelfle-kicker">SHELFLE #{shelfNumber}</p>
              <label className="shelfle-nick">
                <span className="sr-only">Nickname</span>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value.slice(0, 24))}
                  maxLength={24}
                  disabled={finished || answers.length > 0}
                  aria-label="Nickname"
                />
              </label>
            </div>
            <div className="shelfle-score" aria-live="polite">
              <span>{score}</span>
            </div>
          </header>

          <div className="shelfle-meter" aria-hidden>
            <div style={{ width: `${progress}%` }} />
          </div>

          {burst ? (
            <div className={`shelfle-burst tier-${burst.tier}`} role="status">
              <strong>{burst.label}</strong>
              <em>+{burst.points}</em>
              <span className="shelfle-burst-books" aria-hidden>
                ▯ ▯ ▯
              </span>
            </div>
          ) : null}

          {!finished && current ? (
            <form className="shelfle-prompt-card" onSubmit={onSubmit}>
              <p className="shelfle-qnum">
                {current.index + 1} / {prompts.length}
              </p>
              <h2>{current.text}</h2>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={80}
                placeholder="Oddly specific…"
                autoComplete="off"
                disabled={pending || !playerKey}
                required
                minLength={2}
                autoFocus
              />
              <button
                type="submit"
                className="shelfle-begin"
                disabled={pending || !playerKey || draft.trim().length < 2}
              >
                {pending ? "…" : "Stack it"}
              </button>
              {error ? <p className="shelfle-error">{error}</p> : null}
            </form>
          ) : null}

          {finished ? (
            <div className="shelfle-done">
              <h2>Stacked.</h2>
              <p className="shelfle-done-score">{score}</p>
              <ul className="shelfle-recap">
                {answers.map((a) => (
                  <li key={a.promptIndex} className={`tier-${a.tier}`}>
                    <em>{a.answerRaw}</em>
                    <strong>+{a.points}</strong>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {answers.length > 0 && !finished ? (
            <ul className="shelfle-recap mini">
              {answers.map((a) => (
                <li key={a.promptIndex} className={`tier-${a.tier}`}>
                  <em>{a.answerRaw}</em>
                  <strong>+{a.points}</strong>
                </li>
              ))}
            </ul>
          ) : null}

          <aside className="shelfle-board">
            <h3>Today</h3>
            {leaderboard.length ? (
              <ol>
                {leaderboard.slice(0, 8).map((row, i) => (
                  <li
                    key={row.playerKey}
                    className={row.playerKey === playerKey ? "you" : undefined}
                  >
                    <span>{i + 1}</span>
                    <span>
                      {row.displayName}
                      {row.playerKey === playerKey ? " · you" : ""}
                    </span>
                    <strong>{row.totalScore}</strong>
                  </li>
                ))}
              </ol>
            ) : (
              <p>No finishes yet.</p>
            )}
          </aside>

          <div className="shelfle-footbar play">
            <span>STREAK {streak}</span>
            <button type="button" onClick={() => setPhase("how")}>
              How
            </button>
            <Link href="/">Club</Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
