/** Reading dates are calendar days in the club’s timezone (US Eastern). */

const DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** YYYY-MM-DD, or "" when unset. */
export function toDateInput(date: Date | null | undefined): string {
  return date ? DAY.format(date) : "";
}

export function readingYear(date: Date): number {
  return Number(DAY.format(date).slice(0, 4));
}

/** 0 = January */
export function readingMonth(date: Date): number {
  return Number(DAY.format(date).slice(5, 7)) - 1;
}

export function currentReadingYear(): number {
  return readingYear(new Date());
}

/** "" → null (clear). Bad or future input → undefined. */
export function parseDateInput(value: string): Date | null | undefined {
  const v = value.trim();
  if (!v) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return undefined;
  if (v < "1900-01-01" || v > DAY.format(new Date())) return undefined;
  // Noon UTC lands on the same calendar day in Eastern time
  const date = new Date(`${v}T12:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== v) {
    return undefined;
  }
  return date;
}
