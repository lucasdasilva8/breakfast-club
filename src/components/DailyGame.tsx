"use client";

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
  prompts: DailyPrompt[];
  initialAnswers: PriorAnswer[];
  initialScore: number;
  initialFinished: boolean;
  leaderboard: { displayName: string; totalScore: number; playerKey: string }[];
};

const PLAYER_KEY = "bc-daily-player";
const DISPLAY_KEY = "bc-daily-name";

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

export function DailyGame({
  date,
  prompts,
  initialAnswers,
  initialScore,
  initialFinished,
  leaderboard,
}: Props) {
  const [playerKey, setPlayerKey] = useState("");
  const [displayName, setDisplayName] = useState("Reader");
  const [answers, setAnswers] = useState(initialAnswers);
  const [score, setScore] = useState(initialScore);
  const [finished, setFinished] = useState(initialFinished);
  const [draft, setDraft] = useState("");
  const [burst, setBurst] = useState<{
    tier: string;
    label: string;
    points: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const key = ensurePlayerKey();
    setPlayerKey(key);
    try {
      const saved = localStorage.getItem(DISPLAY_KEY);
      if (saved) setDisplayName(saved);
    } catch {
      /* ignore */
    }
    let cancelled = false;
    loadDailyPlay(key).then((state) => {
      if (cancelled) return;
      if (state.answers.length) setAnswers(state.answers);
      if (state.totalScore) setScore(state.totalScore);
      if (state.finished) setFinished(true);
      if (state.displayName) setDisplayName(state.displayName);
    });
    return () => {
      cancelled = true;
    };
  }, []);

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
      setAnswers((prev) => [
        ...prev,
        {
          promptIndex: current.index,
          answerRaw: draft.trim(),
          points: result.points || 0,
          tier: result.tier || "common",
        },
      ]);
      setScore(result.totalScore || 0);
      setFinished(Boolean(result.finished));
      setBurst({
        tier: result.tier || "common",
        label: result.tierLabel || "Common",
        points: result.points || 0,
      });
      setDraft("");
      window.setTimeout(() => setBurst(null), 1600);
      try {
        localStorage.setItem(DISPLAY_KEY, displayName.slice(0, 24));
      } catch {
        /* ignore */
      }
    });
  }

  return (
    <div className="daily-shell">
      <header className="daily-hero">
        <p className="hero-eyebrow">Daily · {date}</p>
        <h1 className="page-title">Rare Shelf</h1>
        <p className="section-intro">
          Five bookish prompts. The rarer your answer among today’s players,
          the more points you get. No login — just play.
        </p>
        <div className="daily-score-row">
          <label className="daily-name-field">
            Nickname
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value.slice(0, 24))}
              maxLength={24}
              disabled={finished || answers.length > 0}
            />
          </label>
          <div className="daily-score-pill" aria-live="polite">
            <span>Score</span>
            <strong>{score}</strong>
          </div>
        </div>
        <div className="daily-progress" aria-hidden>
          <div className="daily-progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <p className="muted-note">
          {finished
            ? "Done for today — come back tomorrow."
            : `Question ${Math.min(step + 1, prompts.length)} of ${prompts.length}`}
        </p>
      </header>

      {burst ? (
        <div className={`daily-burst tier-${burst.tier}`} role="status">
          <span className="daily-burst-tier">{burst.label}</span>
          <span className="daily-burst-points">+{burst.points}</span>
          <span className="daily-burst-spark" aria-hidden>
            ✦
          </span>
        </div>
      ) : null}

      {!finished && current ? (
        <form className="daily-card" onSubmit={onSubmit}>
          <p className="daily-q-kicker">Prompt {current.index + 1}</p>
          <h2 className="daily-prompt">{current.text}</h2>
          <label className="daily-answer-label">
            Your niche answer
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={80}
              placeholder="Make it oddly specific…"
              autoComplete="off"
              disabled={pending || !playerKey}
              required
              minLength={2}
            />
          </label>
          <button
            type="submit"
            className="btn-primary daily-submit"
            disabled={pending || !playerKey || draft.trim().length < 2}
          >
            {pending ? "Scoring…" : "Lock it in →"}
          </button>
          {error ? (
            <p className="rating-error" role="alert">
              {error}
            </p>
          ) : null}
        </form>
      ) : null}

      {finished ? (
        <section className="daily-card daily-done">
          <h2>Today’s haul</h2>
          <p className="daily-final-score">
            <strong>{score}</strong> points
          </p>
          <ul className="daily-recap">
            {answers.map((a) => (
              <li key={a.promptIndex} className={`tier-${a.tier}`}>
                <span>{prompts[a.promptIndex]?.text}</span>
                <em>{a.answerRaw}</em>
                <strong>+{a.points}</strong>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {answers.length && !finished ? (
        <ul className="daily-recap compact">
          {answers.map((a) => (
            <li key={a.promptIndex} className={`tier-${a.tier}`}>
              <em>{a.answerRaw}</em>
              <strong>+{a.points}</strong>
            </li>
          ))}
        </ul>
      ) : null}

      <section className="daily-board">
        <h2>Today’s board</h2>
        <p className="section-intro">Finished plays only — rarest minds rise.</p>
        {leaderboard.length ? (
          <ol className="daily-board-list">
            {leaderboard.map((row, i) => (
              <li
                key={row.playerKey}
                className={row.playerKey === playerKey ? "you" : undefined}
              >
                <span className="daily-rank">{i + 1}</span>
                <span className="daily-board-name">
                  {row.displayName}
                  {row.playerKey === playerKey ? " (you)" : ""}
                </span>
                <strong>{row.totalScore}</strong>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted-note">Be the first to finish today’s five.</p>
        )}
      </section>
    </div>
  );
}
