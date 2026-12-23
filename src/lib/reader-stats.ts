/**
 * Reading numbers and taste comparison for reader profiles.
 * Callers must check `canSeeReading` before showing another reader’s data.
 */
import { compileLibraryTaste } from "@/lib/library-taste";
import { prisma } from "@/lib/prisma";
import { readingYear } from "@/lib/reading-dates";

export async function loadReadingData(userId: string) {
  const [logs, ratings] = await Promise.all([
    prisma.bookLog.findMany({
      where: { userId },
      include: {
        book: {
          select: {
            title: true,
            authors: true,
            coverUrl: true,
            openLibraryWorkId: true,
            subjects: true,
            pageCount: true,
          },
        },
      },
      orderBy: [
        { finishedAt: { sort: "desc", nulls: "last" } },
        { updatedAt: "desc" },
      ],
    }),
    prisma.bookRating.findMany({
      where: { userId },
      select: {
        bookId: true,
        stars: true,
        book: { select: { subjects: true } },
      },
    }),
  ]);
  return { logs, ratings };
}

export type ReadingData = Awaited<ReturnType<typeof loadReadingData>>;
export type ReadingLog = ReadingData["logs"][number];

export function pagesOf(log: ReadingLog): number {
  return log.totalPages || log.book.pageCount || 0;
}

export function tasteOf({ logs, ratings }: ReadingData) {
  const stars = new Map(ratings.map((r) => [r.bookId, r.stars]));
  const logged = new Set(logs.map((l) => l.bookId));
  return compileLibraryTaste([
    ...logs.map((l) => ({
      status: l.status,
      subjects: l.book.subjects,
      stars: stars.get(l.bookId) ?? null,
    })),
    // Rated without a shelf entry still says something about taste
    ...ratings
      .filter((r) => !logged.has(r.bookId))
      .map((r) => ({
        status: "FINISHED",
        subjects: r.book.subjects,
        stars: r.stars,
      })),
  ]);
}

export function summarizeReading(data: ReadingData) {
  const finished = data.logs.filter((l) => l.status === "FINISHED");
  const partial = data.logs.filter(
    (l) => l.status === "READING" || l.status === "DNF"
  );
  const pagesRead =
    finished.reduce((sum, l) => sum + pagesOf(l), 0) +
    partial.reduce((sum, l) => sum + (l.currentPage || 0), 0);
  const averageRating = data.ratings.length
    ? data.ratings.reduce((sum, r) => sum + r.stars, 0) / data.ratings.length
    : null;
  return { finished, booksRead: finished.length, pagesRead, averageRating };
}

export function finishedInYear(data: ReadingData, year: number) {
  return data.logs.filter(
    (l) =>
      l.status === "FINISHED" &&
      l.finishedAt &&
      readingYear(l.finishedAt) === year
  );
}

const MIN_BOOKS = 3;

function bookIds({ logs, ratings }: ReadingData) {
  return new Set([...logs, ...ratings].map((x) => x.bookId));
}

export type TasteMatch =
  | { enough: false }
  | {
      enough: true;
      percent: number;
      sharedGenres: string[];
      bothRead: ReadingLog[];
    };

/** Genre overlap, plus agreement on books both people rated. */
export function tasteMatch(mine: ReadingData, theirs: ReadingData): TasteMatch {
  if (bookIds(mine).size < MIN_BOOKS || bookIds(theirs).size < MIN_BOOKS) {
    return { enough: false };
  }

  const myThemes = tasteOf(mine).themes;
  const theirThemes = new Map(
    tasteOf(theirs).themes.map((t) => [t.label, t.share])
  );
  const overlap = myThemes
    .map((t) => ({
      label: t.label,
      share: Math.min(t.share, theirThemes.get(t.label) || 0),
    }))
    .filter((t) => t.share > 0)
    .sort((a, b) => b.share - a.share);
  const genre =
    myThemes.length && theirThemes.size
      ? Math.min(1, overlap.reduce((sum, t) => sum + t.share, 0))
      : null;

  const myStars = new Map(mine.ratings.map((r) => [r.bookId, r.stars]));
  const agreements = theirs.ratings
    .filter((r) => myStars.has(r.bookId))
    .map((r) => 1 - Math.abs(r.stars - myStars.get(r.bookId)!) / 4);
  const rating = agreements.length
    ? agreements.reduce((sum, a) => sum + a, 0) / agreements.length
    : null;

  if (genre === null && rating === null) return { enough: false };
  const score =
    genre !== null && rating !== null
      ? genre * 0.6 + rating * 0.4
      : (genre ?? rating)!;

  const myFinished = new Set(
    mine.logs.filter((l) => l.status === "FINISHED").map((l) => l.bookId)
  );
  return {
    enough: true,
    percent: Math.round(score * 100),
    sharedGenres: overlap.slice(0, 3).map((t) => t.label),
    bothRead: theirs.logs.filter(
      (l) => l.status === "FINISHED" && myFinished.has(l.bookId)
    ),
  };
}
