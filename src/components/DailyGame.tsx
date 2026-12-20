"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
} from "react";
import {
  loadDailyPlay,
  loadShelfleCatalogs,
  submitDailyAnswer,
} from "@/lib/actions";
import {
  MAX_ANSWER_POINTS,
  PERFECT_SCORE,
  TIER_POINTS,
  bellCurveFromScores,
  climbIntensity,
  metersForTier,
  scorePercentile,
  tierLabel,
  type CatalogTierGroup,
  type DailyPrompt,
  type RarityTier,
} from "@/lib/daily-game";
import {
  msUntilNextShelfleMidnight,
  todayShelfleDate,
} from "@/lib/shelfle-calendar";
import { PixelBookshelf, pickPullTarget } from "@/components/PixelBookshelf";

type PriorAnswer = {
  promptIndex: number;
  answerRaw: string;
  points: number;
  tier: string;
};

type BoardRow = {
  displayName: string;
  totalScore: number;
  playerKey: string;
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
  leaderboard: BoardRow[];
};

const PLAYER_KEY = "bc-daily-player";
const DISPLAY_KEY = "bc-daily-name";
const STREAK_KEY = "bc-shelfle-streak";
const LAST_DAY_KEY = "bc-shelfle-last-day";
const ROUND_SECONDS = 25;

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

function heightFromAnswers(list: PriorAnswer[]): number {
  return list.reduce((sum, a) => sum + metersForTier(a.tier), 0);
}

type Reveal = {
  tier: string;
  label: string;
  points: number;
  title: string;
  matched: boolean;
  autocorrected?: boolean;
  typed?: string | null;
  originX: number;
  originY: number;
  pullRow: number;
  pullIndex: number;
};

function upsertBoard(
  rows: BoardRow[],
  next: BoardRow
): BoardRow[] {
  const without = rows.filter((r) => r.playerKey !== next.playerKey);
  return [...without, next].sort(
    (a, b) => b.totalScore - a.totalScore || a.displayName.localeCompare(b.displayName)
  );
}

export function DailyGame({
  date,
  shelfNumber,
  prompts,
  catalogs,
  initialAnswers,
  initialScore,
  initialFinished,
  leaderboard: initialBoard,
}: Props) {
  const router = useRouter();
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
  const [showCatalog, setShowCatalog] = useState(false);
  const [catalogTab, setCatalogTab] = useState(0);
  const [catalogsState, setCatalogsState] = useState<Catalog[]>(catalogs);
  const [catalogsLoading, setCatalogsLoading] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(ROUND_SECONDS);
  const [timerKey, setTimerKey] = useState(0);
  const [climbPulse, setClimbPulse] = useState(0);
  const [climbTier, setClimbTier] = useState<string | null>(null);
  const [board, setBoard] = useState<BoardRow[]>(initialBoard);

  const draftRef = useRef(draft);
  const submittingRef = useRef(false);
  const submitAnswerRef = useRef<(raw: string, timedOut?: boolean) => void>(
    () => {}
  );
  const inputRef = useRef<HTMLInputElement>(null);

  draftRef.current = draft;

  // Sync when server props change (new day after refresh)
  useEffect(() => {
    setCatalogsState(catalogs);
    setBoard(initialBoard);
    setAnswers(initialAnswers);
    setScore(initialScore);
    setFinished(initialFinished);
  }, [date, catalogs, initialBoard, initialAnswers, initialScore, initialFinished]);

  // New Shelfle day at 12:00 AM ET → reload so prompts / Daily # roll
  useEffect(() => {
    function maybeRollover() {
      if (todayShelfleDate() !== date) {
        window.location.assign("/daily");
      }
    }
    maybeRollover();
    let timeoutId = 0;
    const schedule = () => {
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        maybeRollover();
        schedule();
      }, msUntilNextShelfleMidnight() + 400);
    };
    schedule();
    const id = window.setInterval(maybeRollover, 15_000);
    const onVis = () => {
      if (document.visibilityState === "visible") maybeRollover();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearTimeout(timeoutId);
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [date]);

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
    loadDailyPlay(key, { includeLeaderboard: false }).then((state) => {
      if (cancelled) return;
      if (state.date && state.date !== date) {
        router.refresh();
        return;
      }
      if (state.answers.length) {
        setAnswers(state.answers);
        setPhase("play");
      }
      if (state.totalScore) setScore(state.totalScore);
      if (state.finished) {
        setFinished(true);
        setShowCatalog(false);
        setPhase("play");
        setStreak(updateStreak(date, true));
        loadDailyPlay(key, { includeLeaderboard: true }).then((full) => {
          if (!cancelled && full.leaderboard?.length) setBoard(full.leaderboard);
        });
      }
      if (state.displayName) setDisplayName(state.displayName);
    });
    return () => {
      cancelled = true;
    };
  }, [date, router]);

  // Catalogs are heavy — fetch only when the player opens “what you could’ve said”
  useEffect(() => {
    if (!showCatalog || catalogsState.length || catalogsLoading) return;
    let cancelled = false;
    setCatalogsLoading(true);
    loadShelfleCatalogs()
      .then((rows) => {
        if (!cancelled) setCatalogsState(rows);
      })
      .finally(() => {
        if (!cancelled) setCatalogsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [showCatalog, catalogsState.length, catalogsLoading]);

  const step = answers.length;
  const current = prompts[step];
  const height = useMemo(() => heightFromAnswers(answers), [answers]);
  const maxHeight = prompts.length * MAX_ANSWER_POINTS;
  const climbPct = Math.min(100, (height / Math.max(1, maxHeight)) * 100);
  const ladderRungs = 14;

  const submitAnswer = useCallback(
    (raw: string, timedOut = false) => {
      if (
        !playerKey ||
        pending ||
        finished ||
        !current ||
        reveal ||
        submittingRef.current
      ) {
        return;
      }
      const text = raw.trim() || (timedOut ? "timed out" : "");
      if (!timedOut && text.length < 2) return;

      submittingRef.current = true;
      setError(null);
      const fd = new FormData();
      fd.set("playerKey", playerKey);
      fd.set("displayName", displayName);
      fd.set("promptIndex", String(current.index));
      fd.set("answer", text);
      if (timedOut) fd.set("timedOut", "1");

      const pull = pickPullTarget(
        (current.index + 1) * 9973 + text.length * 131 + Date.now() % 97
      );

      startTransition(async () => {
        const result = await submitDailyAnswer(fd);
        submittingRef.current = false;
        if (!result.ok) {
          setError(
            result.message ||
              (result.retry
                ? "Not on this shelf — try another title."
                : "Couldn’t save that.")
          );
          // Keep the prompt + timer; select text so they can overwrite quickly
          window.setTimeout(() => {
            inputRef.current?.focus();
            inputRef.current?.select();
          }, 40);
          return;
        }
        const matched = Boolean(result.matchedTitle);
        const title =
          result.matchedTitle ||
          (timedOut ? "Timed out" : text);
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
        if (result.finished) {
          setBoard((prev) =>
            upsertBoard(prev, {
              playerKey,
              displayName: displayName.slice(0, 24) || "Reader",
              totalScore: result.totalScore || 0,
            })
          );
          loadDailyPlay(playerKey, { includeLeaderboard: true }).then(
            (state) => {
              if (state.leaderboard?.length) setBoard(state.leaderboard);
            }
          );
        }
        const tier = result.tier || "miss";
        setReveal({
          tier,
          label: result.tierLabel || "Misshelved",
          points: result.points || 0,
          title,
          matched,
          autocorrected: Boolean(result.autocorrected),
          typed: result.typed || null,
          originX: pull.x,
          originY: pull.y,
          pullRow: pull.row,
          pullIndex: pull.index,
        });
        if (matched) {
          // Climb once the shelf tease + open have finished
          window.setTimeout(() => {
            setClimbTier(tier);
            setClimbPulse(climbIntensity(tier));
            window.setTimeout(() => {
              setClimbPulse(0);
              setClimbTier(null);
            }, 1200 + climbIntensity(tier) * 500);
          }, 1950);
        }
        setDraft("");
        setError(null);
        try {
          localStorage.setItem(DISPLAY_KEY, displayName.slice(0, 24));
        } catch {
          /* ignore */
        }
      });
    },
    [
      answers,
      current,
      displayName,
      finished,
      pending,
      playerKey,
      reveal,
      startTransition,
    ]
  );

  submitAnswerRef.current = submitAnswer;

  const fieldStats = useMemo(() => {
    const scores = board.map((r) => r.totalScore);
    const yours =
      finished && playerKey
        ? board.find((r) => r.playerKey === playerKey)?.totalScore ?? score
        : score;
    const withYou =
      finished && playerKey && !board.some((r) => r.playerKey === playerKey)
        ? [...scores, yours]
        : scores.length
          ? scores
          : [yours];
    const curve = bellCurveFromScores(withYou, PERFECT_SCORE);
    const pct = scorePercentile(withYou, yours);
    const youX = Math.max(0, Math.min(PERFECT_SCORE, yours));
    return { curve, pct, yours, youX, n: withYou.length };
  }, [board, finished, playerKey, score]);

  // 25s round timer — deps avoid submitAnswer identity so timeout can’t remount/reset
  useEffect(() => {
    if (phase !== "play" || finished || reveal || !current || !playerKey) {
      return;
    }
    setSecondsLeft(ROUND_SECONDS);
    const started = Date.now();
    const id = window.setInterval(() => {
      const left = Math.max(
        0,
        ROUND_SECONDS - Math.floor((Date.now() - started) / 1000)
      );
      setSecondsLeft(left);
      if (left <= 0) {
        window.clearInterval(id);
        submitAnswerRef.current(draftRef.current, true);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [phase, finished, reveal, current?.index, playerKey, timerKey]);

  useEffect(() => {
    if (phase === "play" && !finished && !reveal && current) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 80);
      return () => window.clearTimeout(t);
    }
  }, [phase, finished, reveal, current?.index]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitAnswer(draft, false);
  }

  function dismissReveal() {
    const wasLast = Boolean(reveal) && answers.length >= prompts.length;
    setReveal(null);
    setTimerKey((k) => k + 1);
    if (wasLast || finished) {
      setFinished(true);
      setShowCatalog(false);
      setStreak(updateStreak(date, true));
    }
  }

  function answerForPrompt(promptIndex: number) {
    return answers.find((a) => a.promptIndex === promptIndex) || null;
  }

  function titleLooksLikeYours(title: string, yours: string | undefined) {
    if (!yours) return false;
    const a = title.trim().toLowerCase();
    const b = yours.trim().toLowerCase();
    return Boolean(a && b && a === b);
  }

  function rarityLabel(tier: string) {
    if (tier === "miss") return tierLabel("miss");
    return tierLabel((tier as RarityTier) || "common");
  }

  const timerPct = (secondsLeft / ROUND_SECONDS) * 100;

  const litRungs = Math.round((climbPct / 100) * ladderRungs);

  return (
    <div
      className={`shelfle-stage phase-${phase}${
        climbPulse > 0 ? " is-climbing" : ""
      }${climbTier ? ` climb-${climbTier}` : ""}`}
      style={
        climbPulse > 0
          ? ({ ["--climb-amp"]: climbPulse } as CSSProperties)
          : undefined
      }
    >
      <PixelBookshelf
        climbPct={climbPct}
        pullRow={reveal?.pullRow ?? null}
        pullIndex={reveal?.pullIndex ?? null}
        pullTier={reveal?.tier ?? null}
      />
      <div className="shelfle-scanlines" aria-hidden />
      <div className="shelfle-cafe-wash" aria-hidden />

      <aside className="shelfle-ladder" aria-hidden>
        <div className="shelfle-ladder-rail" />
        <div className="shelfle-ladder-rail right" />
        {Array.from({ length: ladderRungs }).map((_, i) => {
          const fromTop = ladderRungs - 1 - i;
          const on = fromTop < litRungs;
          return (
            <span
              key={i}
              className={`shelfle-ladder-rung${on ? " on" : ""}`}
              style={{ top: `${8 + (fromTop / (ladderRungs - 1)) * 78}%` }}
            />
          );
        })}
        <div
          className="shelfle-ladder-climber"
          style={{
            // % of ladder height (parent) — not translateY%, which is relative to the character
            bottom: `${5 + climbPct * 0.82}%`,
          }}
        >
          <span className="climber-book" />
          <span className="climber-head" />
          <span className="climber-body" />
          <span className="climber-arm climber-arm-l" />
          <span className="climber-arm climber-arm-r" />
          <span className="climber-leg climber-leg-l" />
          <span className="climber-leg climber-leg-r" />
        </div>
      </aside>

      {reveal ? (
        <div className="shelfle-reveal" role="dialog" aria-modal="true">
          <button
            type="button"
            className="shelfle-reveal-backdrop"
            aria-label="Continue"
            onClick={dismissReveal}
          />
          <div
            className={`shelfle-flight-book tier-${reveal.tier}`}
            style={{
              ["--pull-x" as string]: reveal.originX,
              ["--pull-y" as string]: reveal.originY,
            }}
            aria-hidden
          />
          <div
            className="shelfle-pull-motes"
            style={{
              ["--pull-x" as string]: reveal.originX,
              ["--pull-y" as string]: reveal.originY,
            }}
            aria-hidden
          >
            <i /><i /><i /><i /><i /><i />
          </div>
          <div
            className={`shelfle-pull-book tier-${reveal.tier}${
              reveal.matched ? " is-hit" : " is-miss"
            }`}
            style={{
              ["--pull-x" as string]: reveal.originX,
              ["--pull-y" as string]: reveal.originY,
            }}
          >
            <div className="shelfle-pull-glow" />
            <div className="shelfle-pull-spine" aria-hidden />
            <div className="shelfle-pull-cover">
              <p className="shelfle-pull-tier">{reveal.label}</p>
              <h2 className="shelfle-pull-title">{reveal.title}</h2>
              {reveal.autocorrected && reveal.typed ? (
                <p className="shelfle-pull-fix">corrected from “{reveal.typed}”</p>
              ) : null}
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
          <p className="shelfle-tag">
            7 prompts · 25s each · Lost Folio = {MAX_ANSWER_POINTS} pts
          </p>
          <button
            type="button"
            className="shelfle-begin"
            onClick={() => {
              setPhase("play");
              setTimerKey((k) => k + 1);
            }}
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
            <li>Seven prompts today — same for everyone. Enter to pull.</li>
            <li>Wide open shelves: curated hits, autocorrect, plus real catalog matches.</li>
            <li>
              Wrong titles stay misshelved — keep guessing until one lands or the
              25s runs out.
            </li>
            <li>
              Same rarity = same points every prompt. Dog-ear 12 → Lost Folio{" "}
              {MAX_ANSWER_POINTS} (points = meters).
            </li>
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
            onClick={() => {
              setPhase("play");
              setTimerKey((k) => k + 1);
            }}
          >
            Got it — play
          </button>
        </section>
      ) : null}

      {phase === "play" ? (
        <section className={`shelfle-play${finished ? " done" : ""}`}>
          <header className="shelfle-hud">
            <div className="shelfle-hud-pod">
              <span>HEIGHT</span>
              <strong>{height}m</strong>
            </div>
            <div className="shelfle-hud-mid">
              <span>
                PROMPT {Math.min(step + 1, prompts.length)} OF {prompts.length}
              </span>
              <div className="shelfle-hud-bar">
                <div
                  style={{
                    width: `${(answers.length / prompts.length) * 100}%`,
                  }}
                />
              </div>
            </div>
            <div className="shelfle-hud-pod">
              <span>SCORE</span>
              <strong>{score}</strong>
            </div>
          </header>

          {!finished && current && !reveal ? (
            <>
              <div className="shelfle-prompt-panel">
                <h2>{current.text}</h2>
                <p className="shelfle-hint">rarer answers climb higher</p>
              </div>

              <form className="shelfle-dive-bar" onSubmit={onSubmit}>
                <div
                  className={`shelfle-timer${secondsLeft <= 5 ? " urgent" : ""}`}
                  aria-label={`${secondsLeft} seconds left`}
                >
                  <svg viewBox="0 0 36 36" aria-hidden>
                    <circle className="shelfle-timer-track" cx="18" cy="18" r="15.5" />
                    <circle
                      className="shelfle-timer-fill"
                      cx="18"
                      cy="18"
                      r="15.5"
                      style={{
                        strokeDasharray: `${timerPct} 100`,
                      }}
                    />
                  </svg>
                  <span>{secondsLeft}</span>
                </div>

                <input
                  ref={inputRef}
                  className="shelfle-dive-input"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value.slice(0, 80))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      submitAnswer(draft, false);
                    }
                  }}
                  maxLength={80}
                  placeholder="type one answer"
                  autoComplete="off"
                  disabled={pending || !playerKey}
                  aria-label="Your answer"
                />

                <button
                  type="submit"
                  className="shelfle-dive-btn"
                  disabled={pending || !playerKey || draft.trim().length < 2}
                >
                  {pending ? "…" : "PULL"}
                </button>
              </form>
              {error ? <p className="shelfle-error hud">{error}</p> : null}

              <label className="shelfle-nick-inline">
                <span className="sr-only">Nickname</span>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value.slice(0, 24))}
                  onBlur={() => {
                    const cleaned = displayName.trim().slice(0, 24);
                    if (!cleaned) setDisplayName("Reader");
                  }}
                  maxLength={24}
                  disabled={answers.length > 0}
                  aria-label="Nickname"
                  placeholder="nickname"
                  autoComplete="nickname"
                />
              </label>
            </>
          ) : null}

          {finished && !reveal ? (
            <div className="shelfle-end-wrap">
              <section className="shelfle-results" aria-label="Today’s results">
                <p className="shelfle-results-kicker">
                  Shelf #{shelfNumber} · {date}
                </p>
                <header className="shelfle-results-hero">
                  <div>
                    <p className="shelfle-results-score">{fieldStats.yours}</p>
                    <p className="shelfle-results-meters">{height}m climbed</p>
                  </div>
                  <p className="shelfle-results-pct">
                    Better than{" "}
                    <strong>{fieldStats.pct.beatPct}%</strong>
                    <span> of today’s players</span>
                  </p>
                </header>

                <div
                  className="shelfle-curve"
                  role="img"
                  aria-label={`Score curve. You scored ${fieldStats.yours}. Better than ${fieldStats.pct.beatPct}% of today’s players.`}
                >
                  <svg
                    className="shelfle-curve-svg"
                    viewBox={`0 0 ${fieldStats.curve.vbW} ${fieldStats.curve.vbH}`}
                    preserveAspectRatio="none"
                  >
                    <path
                      className="shelfle-curve-area"
                      d={fieldStats.curve.area}
                    />
                    <path
                      className="shelfle-curve-line"
                      d={fieldStats.curve.line}
                    />
                    <line
                      className="shelfle-curve-you-line"
                      x1={fieldStats.youX}
                      x2={fieldStats.youX}
                      y1={8}
                      y2={fieldStats.curve.vbH - fieldStats.curve.padBot}
                    />
                  </svg>
                  <div className="shelfle-curve-meta">
                    <div className="shelfle-curve-axis">
                      {[0, 100, 200, 300, 400, 500, 600, 700].map((t) => (
                        <span key={t}>{t}</span>
                      ))}
                    </div>
                    <span
                      className="shelfle-curve-you-label"
                      style={{
                        left: `${(fieldStats.youX / PERFECT_SCORE) * 100}%`,
                      }}
                    >
                      YOU
                    </span>
                  </div>
                </div>

                <div className="shelfle-recap-block">
                  <h3 className="shelfle-end-heading">Your climbs</h3>
                  <ol className="shelfle-recap">
                    {prompts.map((p) => {
                      const yours = answerForPrompt(p.index);
                      return (
                        <li
                          key={p.id}
                          className={
                            yours
                              ? `tier-${yours.tier}`
                              : "tier-miss"
                          }
                        >
                          <span className="shelfle-recap-q">Q{p.index + 1}</span>
                          <div className="shelfle-recap-body">
                            <em>{yours?.answerRaw || "—"}</em>
                            <span className="shelfle-recap-meta">
                              {yours
                                ? `${rarityLabel(yours.tier)} · +${yours.points}`
                                : "missed"}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>

                <button
                  type="button"
                  className="shelfle-begin shelfle-results-catalog-btn"
                  onClick={() => setShowCatalog((v) => !v)}
                >
                  {showCatalog ? "Hide answer shelf" : "What you could’ve said"}
                </button>
              </section>

              {showCatalog ? (
                <div className="shelfle-catalog">
                  <header className="shelfle-catalog-head">
                    <h3>Answer shelf</h3>
                    <p>Titles that counted today, by rarity.</p>
                  </header>
                  {catalogsLoading && !catalogsState.length ? (
                    <p className="shelfle-catalog-loading">Loading shelves…</p>
                  ) : null}
                  <div className="shelfle-catalog-tabs" role="tablist">
                    {(catalogsState.length
                      ? catalogsState
                      : prompts.map((p) => ({
                          promptIndex: p.index,
                          text: p.text,
                          groups: [] as CatalogTierGroup[],
                        }))
                    ).map((c, i) => {
                      const yours = answerForPrompt(c.promptIndex);
                      return (
                        <button
                          key={c.promptIndex}
                          type="button"
                          role="tab"
                          aria-selected={catalogTab === i}
                          className={catalogTab === i ? "on" : undefined}
                          onClick={() => setCatalogTab(i)}
                        >
                          <span>Q{i + 1}</span>
                          {yours ? (
                            <small>+{yours.points}</small>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                  {catalogsState[catalogTab] ? (
                    <div className="shelfle-catalog-panel">
                      <p className="shelfle-catalog-q">
                        {catalogsState[catalogTab].text}
                      </p>
                      {(() => {
                        const yours = answerForPrompt(
                          catalogsState[catalogTab].promptIndex
                        );
                        return (
                          <p
                            className={`shelfle-catalog-yours${
                              yours && yours.tier !== "miss" ? " hit" : " miss"
                            }`}
                          >
                            <span>You said</span>
                            <strong>{yours?.answerRaw || "—"}</strong>
                            <em>
                              {yours
                                ? `${rarityLabel(yours.tier)} · +${yours.points}`
                                : "no pull"}
                            </em>
                          </p>
                        );
                      })()}
                      {catalogsState[catalogTab].groups.length ? (
                        catalogsState[catalogTab].groups.map((g) => {
                          const yours = answerForPrompt(
                            catalogsState[catalogTab].promptIndex
                          );
                          return (
                            <div
                              key={g.tier}
                              className={`shelfle-catalog-tier tier-${g.tier}`}
                            >
                              <h4>
                                <span>{g.label}</span>
                                <span className="shelfle-catalog-pts">
                                  +{g.points ?? TIER_POINTS[g.tier]}
                                </span>
                                <span className="shelfle-catalog-count">
                                  {g.titles.length}
                                </span>
                              </h4>
                              <ul>
                                {g.titles.map((t) => (
                                  <li
                                    key={t}
                                    className={
                                      titleLooksLikeYours(t, yours?.answerRaw)
                                        ? "yours"
                                        : undefined
                                    }
                                  >
                                    {t}
                                    {titleLooksLikeYours(t, yours?.answerRaw)
                                      ? " · you"
                                      : ""}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          );
                        })
                      ) : !catalogsLoading ? (
                        <p className="shelfle-catalog-empty">
                          No locked answers for this prompt yet.
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}

              <aside className="shelfle-board">
                <h3>Today’s shelf</h3>
                {board.length ? (
                  <ol>
                    {board.slice(0, 10).map((row, i) => (
                      <li
                        key={row.playerKey}
                        className={
                          row.playerKey === playerKey ? "you" : undefined
                        }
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
                  <p>No finishes yet — you’re first on the shelf.</p>
                )}
              </aside>
            </div>
          ) : null}

          <div className="shelfle-footbar play">
            <span>SHELF #{shelfNumber}</span>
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
