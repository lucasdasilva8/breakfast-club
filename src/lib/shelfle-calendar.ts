/**
 * Shelfle’s puzzle day — one shared calendar for everyone, rolling at
 * 12:00 AM America/New_York (not UTC, which flips at 7 PM Eastern).
 */
export const SHELFLE_TZ = "America/New_York";

const DATE_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: SHELFLE_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** YYYY-MM-DD for the current Shelfle day. */
export function todayShelfleDate(now: Date = new Date()): string {
  return DATE_FMT.format(now);
}

/**
 * Milliseconds until the next Shelfle midnight (ET).
 * Binary-searches the instant the calendar date string changes (DST-safe).
 */
export function msUntilNextShelfleMidnight(now: Date = new Date()): number {
  const today = todayShelfleDate(now);
  let lo = now.getTime();
  let hi = lo + 36 * 60 * 60 * 1000;
  while (hi - lo > 200) {
    const mid = Math.floor((lo + hi) / 2);
    if (todayShelfleDate(new Date(mid)) === today) lo = mid;
    else hi = mid;
  }
  return Math.max(250, hi - now.getTime());
}
