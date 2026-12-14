"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { loadDailyPlay, submitDailyAnswer } from "@/lib/actions";
import type { CatalogTierGroup, DailyPrompt } from "@/lib/daily-game";

type PriorAnswer = {
  promptIndex: number;
  answerRaw: string;
  points: number;
  tier: string;
};

type Catalog = {
  promptIndex: number;
  text: string;
  groups: CatalogTierGroup[];
};

type Props = {
  date: string;
  shelfNumber: number;
  prompts: DailyPrompt[];
  catalogs: Catalog[];
  initialAnswers: PriorAnswer[];
  initialScore: number;
  initialFinished: boolean;
  leaderboard: { displayName: string; totalScore: number; playerKey: string }[];
};

const PLAYER_KEY = "bc-daily-player";
const DISPLAY_KEY = "bc-daily-name";
const STREAK_KEY = "bc-shelfle-streak";
const LAST_DAY_KEY = "bc-shelfle-last-day";

const SPINE_COLORS = [
  "#8f3d2a",
  "#c47a2c",
  "#5a7a4a",
  "#3d5a80",
  "#6b4c8a",
  "#b85c38",
  "#2f5d50",
  "#9a3412",
  "#4a5568",
  "#7c3a2d",
];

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

type Reveal = {
  tier: string;
  label: string;
  points: number;
  title: string;
  matched: boolean;
};

export function DailyGame({
  date,
  shelfNumber,
  prompts,
  catalogs,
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
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [showCatalog, setShowCatalog] = useState(initialFinished);
  const [catalogTab, setCatalogTab] = useState(0);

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
        setShowCatalog(true);
        setPhase("play");
        setStreak(updateStreak(date, true));
      }
      if (state.displayName) setDisplayName(state.displayName);
    });
    return () => {
      cancelled = true;
    };
  }, [date]);

  const step = answers.length;
  const current = prompts[step];
  const progress = useMemo(
    () => Math.round((answers.length / prompts.length) * 100),
    [answers.length, prompts.length]
  );

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!playerKey || pending || finished || !current || reveal) return;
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
      const matched = Boolean(result.matchedTitle);
      const title = result.matchedTitle || draft.trim();
      const nextAnswers = [
        ...answers,
        {
          promptIndex: current.index,
          answerRaw: title,
          points: result.points || 0,
          tier: result.tier || "miss",
        },
      ];
      setAnswers(nextAnswers);
      setScore(result.totalScore || 0);
      setFinished(Boolean(result.finished));
      setReveal({
        tier: result.tier || "miss",
        label: result.tierLabel || "Misshelved",
        points: result.points || 0,
        title,
        matched,
      });
      setDraft("");
      try {
        localStorage.setItem(DISPLAY_KEY, displayName.slice(0, 24));
      } catch {
        /* ignore */
      }
    });
  }

  function dismissReveal() {
    const wasLast = Boolean(reveal) && answers.length >= prompts.length;
    setReveal(null);
    if (wasLast || finished) {
      setFinished(true);
      setShowCatalog(true);
      setStreak(updateStreak(date, true));
    }
  }

  const litSlots = answers.length;

  return (
    <div className={`shelfle-stage phase-${phase}`}>
      <div className="shelfle-pixel-grid" aria-hidden />

      <div className="shelfle-bookshelf" aria-hidden>
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="shelfle-shelf-row">
            <div className="shelfle-shelf-plank" />
            <div className="shelfle-spines">
              {Array.from({ length: 10 }).map((_, i) => {
                const slot = row * 10 + i;
                const pulled =
                  reveal && slot === (answers.length - 1) % 40;
                const filled = slot < answers.length * 3;
                return (
                  <span
                    key={i}
                    className={`shelfle-spine${pulled ? " pulled" : ""}${
                      filled ? " filled" : ""
                    }`}
                    style={{
                      background: SPINE_COLORS[(row * 3 + i) % SPINE_COLORS.length],
                      height: `${58 + ((row + i) % 5) * 7}%`,
                    }}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {reveal ? (
        <div className="shelfle-reveal" role="dialog" aria-modal="true">
          <button
            type="button"
            className="shelfle-reveal-backdrop"
            aria-label="Continue"
            onClick={dismissReveal}
          />
          <div className={`shelfle-pull-book tier-${reveal.tier}`}>
            <div className="shelfle-pull-glow" />
            <div className="shelfle-pull-cover">
              <p className="shelfle-pull-tier">{reveal.label}</p>
              <h2 className="shelfle-pull-title">{reveal.title}</h2>
              <p className="shelfle-pull-pts">
                {reveal.matched ? `+${reveal.points}` : "not on the shelf"}
              </p>
            </div>
            <button
              type="button"
              className="shelfle-begin shelfle-reveal-ok"
              onClick={dismissReveal}
            >
              {answers.length >= prompts.length ? "See the shelf" : "Next"}
            </button>
          </div>
        </div>
      ) : null}

      {phase === "splash" ? (
        <section className="shelfle-splash">
          <p className="shelfle-kicker">DAILY #{shelfNumber}</p>
          <h1 className="shelfle-title">
            <span>S</span>
            <span>H</span>
            <span>E</span>
            <span>L</span>
            <span>F</span>
            <span>L</span>
            <span>E</span>
          </h1>
          <p className="shelfle-tag">5 pulls · rarer books glow brighter</p>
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
            <span>STREAK {streak}</span>
            <Link href="/">Breakfast Club</Link>
          </div>
        </section>
      ) : null}

      {phase === "how" ? (
        <section className="shelfle-how">
          <h2>How to play</h2>
          <ol>
            <li>Each prompt has a hidden shelf of real answers.</li>
            <li>Rarer pulls score more (Dog-ear → Lost Folio).</li>
            <li>After five, peek at every book you could’ve named.</li>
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

          <div className="shelfle-slot-row" aria-hidden>
            {prompts.map((_, i) => (
              <span
                key={i}
                className={`shelfle-slot${i < litSlots ? " on" : ""}${
                  answers[i] ? ` tier-${answers[i].tier}` : ""
                }`}
              />
            ))}
          </div>

          {!finished && current && !reveal ? (
            <form className="shelfle-prompt-card" onSubmit={onSubmit}>
              <p className="shelfle-qnum">
                {current.index + 1} / {prompts.length}
              </p>
              <h2>{current.text}</h2>
              <label className="shelfle-answer-wrap">
                <span className="sr-only">Your answer</span>
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value.slice(0, 80))}
                  maxLength={80}
                  placeholder="Name a book…"
                  autoComplete="off"
                  disabled={pending || !playerKey}
                  required
                  minLength={2}
                  rows={3}
                  autoFocus
                />
              </label>
              <button
                type="submit"
                className="shelfle-begin"
                disabled={pending || !playerKey || draft.trim().length < 2}
              >
                {pending ? "…" : "Pull it"}
              </button>
              {error ? <p className="shelfle-error">{error}</p> : null}
            </form>
          ) : null}

          {finished && !reveal ? (
            <div className="shelfle-done">
              <h2>Stacked.</h2>
              <p className="shelfle-done-score">{score}</p>
              <ul className="shelfle-recap">
                {answers.map((a) => (
                  <li key={a.promptIndex} className={`tier-${a.tier}`}>
                    <em>{a.answerRaw}</em>
                    <strong>{a.points ? `+${a.points}` : "—"}</strong>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="shelfle-begin"
                onClick={() => setShowCatalog((v) => !v)}
              >
                {showCatalog ? "Hide answers" : "What you could’ve said"}
              </button>
            </div>
          ) : null}

          {finished && showCatalog && !reveal ? (
            <div className="shelfle-catalog">
              <div className="shelfle-catalog-tabs">
                {catalogs.map((c, i) => (
                  <button
                    key={c.promptIndex}
                    type="button"
                    className={catalogTab === i ? "on" : undefined}
                    onClick={() => setCatalogTab(i)}
                  >
                    Q{i + 1}
                  </button>
                ))}
              </div>
              {catalogs[catalogTab] ? (
                <div className="shelfle-catalog-panel">
                  <p className="shelfle-catalog-q">{catalogs[catalogTab].text}</p>
                  {catalogs[catalogTab].groups.map((g) => (
                    <div key={g.tier} className={`shelfle-catalog-tier tier-${g.tier}`}>
                      <h4>{g.label}</h4>
                      <ul>
                        {g.titles.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {!finished && answers.length > 0 && !reveal ? (
            <ul className="shelfle-recap mini">
              {answers.map((a) => (
                <li key={a.promptIndex} className={`tier-${a.tier}`}>
                  <em>{a.answerRaw}</em>
                  <strong>{a.points ? `+${a.points}` : "—"}</strong>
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
