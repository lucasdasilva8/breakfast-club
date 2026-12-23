import { prisma } from "@/lib/prisma";
import {
  CLUB_CATEGORIES,
  genresFromBook,
  type ClubCategory,
} from "@/lib/genres";
import {
  estimateChapterCount,
  fetchPageCount,
  fetchWork,
} from "@/lib/openlibrary";

export type CatalogSort =
  | "title"
  | "rating"
  | "popularity"
  | "year"
  | "newest";

async function findBook(workId: string) {
  return prisma.book.findUnique({
    where: { openLibraryWorkId: workId },
    include: { chapters: { orderBy: { index: "asc" } } },
  });
}

export async function ensureBook(workId: string, chapterHint?: number) {
  const existing = await findBook(workId);
  if (existing) {
    const needsMeta =
      !existing.description?.trim() ||
      !existing.subjects ||
      existing.subjects === "[]" ||
      !existing.coverUrl ||
      existing.publishedYear == null;
    if (!needsMeta) return existing;

    const work = await fetchWork(workId);
    if (!work) {
      // Avoid refetch loops when Open Library has no year/description.
      if (existing.publishedYear == null) {
        return prisma.book.update({
          where: { id: existing.id },
          data: { publishedYear: existing.publishedYear ?? 0 },
          include: { chapters: { orderBy: { index: "asc" } } },
        });
      }
      return existing;
    }

    return prisma.book.update({
      where: { id: existing.id },
      data: {
        description: existing.description?.trim()
          ? existing.description
          : work.description || "",
        subjects:
          existing.subjects && existing.subjects !== "[]"
            ? existing.subjects
            : JSON.stringify(work.subjects),
        coverUrl: existing.coverUrl || work.coverUrl,
        publishedYear: existing.publishedYear ?? work.publishedYear ?? 0,
      },
      include: { chapters: { orderBy: { index: "asc" } } },
    });
  }

  const work = await fetchWork(workId);
  if (!work) return null;

  const chapterCount = chapterHint || estimateChapterCount();

  try {
    return await prisma.book.create({
      data: {
        openLibraryWorkId: work.openLibraryWorkId,
        title: work.title,
        authors: work.authors,
        coverUrl: work.coverUrl,
        description: work.description || "",
        subjects: JSON.stringify(work.subjects),
        publishedYear: work.publishedYear,
        chapterCount,
        chapters: {
          create: Array.from({ length: chapterCount }, (_, i) => ({
            index: i + 1,
            title: `Chapter ${i + 1}`,
          })),
        },
      },
      include: { chapters: { orderBy: { index: "asc" } } },
    });
  } catch (error) {
    // Race with parallel ensureBook (e.g. generateMetadata + page)
    const raced = await findBook(workId);
    if (raced) return raced;
    throw error;
  }
}

/** Look up and remember a book’s page count (0 = Open Library has none). */
export async function ensurePageCount(book: {
  id: string;
  openLibraryWorkId: string;
  pageCount: number | null;
}): Promise<number> {
  if (book.pageCount != null) return book.pageCount;
  const pages = await fetchPageCount(book.openLibraryWorkId);
  if (pages == null) return 0;
  await prisma.book.update({
    where: { id: book.id },
    data: { pageCount: pages },
  });
  return pages;
}

export async function browseCatalog(options: {
  query?: string;
  category?: string;
  sort?: CatalogSort;
  limit?: number;
}) {
  const query = options.query?.trim().toLowerCase() || "";
  const sort = options.sort || "title";
  const category = options.category?.trim() || "";
  const limit = options.limit ?? 120;

  const books = await prisma.book.findMany({
    take: 1000,
    orderBy: { title: "asc" },
  });

  const ids = books.map((b) => b.id);
  const [ratings, commentGroups, chapters] = await Promise.all([
    prisma.bookRating.groupBy({
      by: ["bookId"],
      where: { bookId: { in: ids } },
      _avg: { stars: true },
      _count: { _all: true },
    }),
    prisma.comment.groupBy({
      by: ["chapterId"],
      _count: { _all: true },
    }),
    prisma.chapter.findMany({
      where: { bookId: { in: ids } },
      select: { id: true, bookId: true },
    }),
  ]);

  const ratingMap = new Map(
    ratings.map((r) => [
      r.bookId,
      { average: r._avg.stars || 0, count: r._count._all },
    ])
  );
  const chapterToBook = new Map(chapters.map((c) => [c.id, c.bookId]));
  const popularity = new Map<string, number>();
  for (const g of commentGroups) {
    const bookId = chapterToBook.get(g.chapterId);
    if (!bookId) continue;
    popularity.set(bookId, (popularity.get(bookId) || 0) + g._count._all);
  }

  const validCategory = CLUB_CATEGORIES.includes(category as ClubCategory)
    ? (category as ClubCategory)
    : null;

  const STARTER_TITLES = [
    "pride and prejudice",
    "1984",
    "the hobbit",
    "dune",
    "circe",
    "the hunger games",
    "the great gatsby",
    "the handmaid",
    "project hail mary",
    "little women",
    "to kill a mockingbird",
    "the catcher in the rye",
    "harry potter",
    "the lord of the rings",
    "frankenstein",
    "jane eyre",
    "beloved",
    "fahrenheit 451",
    "brave new world",
    "the midnight library",
  ];

  function starterBoost(title: string) {
    const t = title.toLowerCase();
    const idx = STARTER_TITLES.findIndex((s) => t.includes(s));
    return idx === -1 ? 0 : STARTER_TITLES.length - idx;
  }

  let rows = books
    .map((book) => {
      const genres = genresFromBook(book);
      const rating = ratingMap.get(book.id) || { average: 0, count: 0 };
      const commentCount = popularity.get(book.id) || 0;
      return {
        ...book,
        genres,
        average: rating.average,
        ratingCount: rating.count,
        commentCount,
        browseScore:
          commentCount * 10 +
          rating.average * rating.count +
          starterBoost(book.title) +
          (book.description?.trim() ? 2 : 0) +
          (book.coverUrl ? 1 : 0),
      };
    })
    .filter((book) => {
      if (validCategory && !book.genres.includes(validCategory)) return false;
      // Browsing (no query): only show shelf-worthy titles with covers.
      if (!query) {
        if (!book.coverUrl) return false;
        if (book.title === "Untitled" || book.authors === "Unknown author") {
          return false;
        }
      } else {
        const hay =
          `${book.title} ${book.authors} ${book.genres.join(" ")}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

  rows.sort((a, b) => {
    switch (sort) {
      case "rating":
        return b.average - a.average || b.ratingCount - a.ratingCount;
      case "popularity":
        return (
          b.browseScore - a.browseScore ||
          b.commentCount - a.commentCount ||
          a.title.localeCompare(b.title)
        );
      case "year":
        return (b.publishedYear || 0) - (a.publishedYear || 0);
      case "newest":
        return b.createdAt.getTime() - a.createdAt.getTime();
      case "title":
        return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
      default:
        return (
          b.browseScore - a.browseScore ||
          a.title.localeCompare(b.title, undefined, { sensitivity: "base" })
        );
    }
  });

  return rows.slice(0, limit);
}

/** Popular shelf for homepage scrolling — covers + blurbs first. */
export async function getPopularBrowseBooks(limit = 16) {
  return browseCatalog({ sort: "popularity", limit });
}

export async function getTopCommentedBooks(days = 7, limit = 12) {
  try {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const grouped = await prisma.comment.groupBy({
      by: ["chapterId"],
      where: { createdAt: { gte: since } },
      _count: { _all: true },
    });

    if (!grouped.length) return [];

    const chapters = await prisma.chapter.findMany({
      where: { id: { in: grouped.map((g) => g.chapterId) } },
      select: { id: true, bookId: true },
    });

    const counts = new Map<string, number>();
    for (const g of grouped) {
      const chapter = chapters.find((c) => c.id === g.chapterId);
      if (!chapter) continue;
      counts.set(chapter.bookId, (counts.get(chapter.bookId) || 0) + g._count._all);
    }

    const ranked = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit);

    if (!ranked.length) return [];

    const books = await prisma.book.findMany({
      where: { id: { in: ranked.map(([id]) => id) } },
    });

    return ranked
      .map(([id, commentCount]) => {
        const book = books.find((b) => b.id === id);
        if (!book) return null;
        return { ...book, commentCount };
      })
      .filter(Boolean) as (Awaited<ReturnType<typeof prisma.book.findMany>>[number] & {
      commentCount: number;
    })[];
  } catch {
    return [];
  }
}

/** Batch club averages for shelves / cards. */
export async function getRatingsForBookIds(bookIds: string[]) {
  const ids = [...new Set(bookIds.filter(Boolean))];
  if (!ids.length) return new Map<string, { average: number; count: number }>();
  try {
    const rows = await prisma.bookRating.groupBy({
      by: ["bookId"],
      where: { bookId: { in: ids } },
      _avg: { stars: true },
      _count: { _all: true },
    });
    return new Map(
      rows.map((r) => [
        r.bookId,
        { average: r._avg.stars || 0, count: r._count._all },
      ])
    );
  } catch {
    return new Map<string, { average: number; count: number }>();
  }
}

export async function getBookRatingSummary(bookId: string, userId?: string | null) {
  try {
    const [agg, mine] = await Promise.all([
      prisma.bookRating.aggregate({
        where: { bookId },
        _avg: { stars: true },
        _count: { _all: true },
      }),
      userId
        ? prisma.bookRating.findUnique({
            where: { userId_bookId: { userId, bookId } },
          })
        : Promise.resolve(null),
    ]);
    return {
      average: agg._avg.stars || 0,
      count: agg._count._all,
      mine: mine?.stars ?? null,
    };
  } catch {
    return { average: 0, count: 0, mine: null as number | null };
  }
}

export async function getTopRatedBooks(limit = 8) {
  try {
    const grouped = await prisma.bookRating.groupBy({
      by: ["bookId"],
      _avg: { stars: true },
      _count: { _all: true },
      orderBy: [{ _avg: { stars: "desc" } }, { _count: { bookId: "desc" } }],
      take: limit,
    });
    if (!grouped.length) return [];
    const books = await prisma.book.findMany({
      where: { id: { in: grouped.map((g) => g.bookId) } },
    });
    return grouped
      .map((g) => {
        const book = books.find((b) => b.id === g.bookId);
        if (!book) return null;
        return {
          ...book,
          average: g._avg.stars || 0,
          ratingCount: g._count._all,
          reason: `${(g._avg.stars || 0).toFixed(1)}★ · ${g._count._all}`,
        };
      })
      .filter(Boolean) as (Awaited<ReturnType<typeof prisma.book.findMany>>[number] & {
      average: number;
      ratingCount: number;
      reason: string;
    })[];
  } catch {
    return [];
  }
}

export async function getClubSuggestedBooks(limit = 8) {
  try {
    const grouped = await prisma.bookSuggestion.groupBy({
      by: ["bookId"],
      _count: { _all: true },
      orderBy: { _count: { bookId: "desc" } },
      take: limit,
    });
    if (!grouped.length) return [];
    const books = await prisma.book.findMany({
      where: { id: { in: grouped.map((g) => g.bookId) } },
    });
    const notes = await prisma.bookSuggestion.findMany({
      where: { bookId: { in: grouped.map((g) => g.bookId) } },
      orderBy: { createdAt: "desc" },
      include: { user: { select: { name: true } } },
      take: limit * 3,
    });
    return grouped
      .map((g) => {
        const book = books.find((b) => b.id === g.bookId);
        if (!book) return null;
        const latest = notes.find((n) => n.bookId === g.bookId);
        return {
          ...book,
          suggestCount: g._count._all,
          reason:
            g._count._all === 1
              ? latest?.user.name
                ? `Suggested by ${latest.user.name}`
                : "Suggested by the club"
              : `${g._count._all} club suggestions`,
          latestNote: latest?.note || "",
        };
      })
      .filter(Boolean) as (Awaited<ReturnType<typeof prisma.book.findMany>>[number] & {
      suggestCount: number;
      reason: string;
      latestNote: string;
    })[];
  } catch {
    return [];
  }
}

export async function getCatalogPicks(
  limit = 12,
  excludeWorkIds: string[] = []
) {
  try {
    const excluded = new Set(excludeWorkIds);
    const books = await prisma.book.findMany({
      orderBy: [{ title: "asc" }],
      take: 240,
    });
    // Prefer titles that look like real books and have covers.
    const filtered = books.filter((book) => {
      if (excluded.has(book.openLibraryWorkId)) return false;
      if (!book.coverUrl) return false;
      if (book.title === "Untitled") return false;
      if (book.authors === "Unknown author") return false;
      return true;
    });
    // Light shuffle so the shelf feels fresh each load
    for (let i = filtered.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [filtered[i], filtered[j]] = [filtered[j], filtered[i]];
    }
    return filtered.slice(0, limit).map((book) => ({
      ...book,
      reason: "Club pick",
    }));
  } catch {
    return [];
  }
}

/** Pull distinct books by openLibraryWorkId, marking them used. */
export function takeDistinctBooks<T extends { openLibraryWorkId: string }>(
  books: T[],
  used: Set<string>,
  limit: number
): T[] {
  const out: T[] = [];
  for (const book of books) {
    const key = book.openLibraryWorkId;
    if (!key || used.has(key)) continue;
    used.add(key);
    out.push(book);
    if (out.length >= limit) break;
  }
  return out;
}

/** Newest catalog additions — including titles just opened from search. */
export async function getRecentlyAddedBooks(
  limit = 8,
  excludeWorkIds: string[] = []
) {
  try {
    const excluded = new Set(excludeWorkIds);
    const books = await prisma.book.findMany({
      where: {
        coverUrl: { not: null },
        NOT: [{ title: "Untitled" }, { authors: "Unknown author" }],
      },
      orderBy: { createdAt: "desc" },
      take: Math.max(limit * 3, 24),
    });
    return books
      .filter((b) => !excluded.has(b.openLibraryWorkId))
      .slice(0, limit)
      .map((book) => ({
        ...book,
        reason: "New on the shelf",
      }));
  } catch {
    return [];
  }
}

export type MarginPreview = {
  bookTitle: string;
  workId: string;
  chapterTitle: string;
  chapterId: string;
  noteCount: number;
  hasExamples: boolean;
  notes: {
    id: string;
    body: string;
    author: string;
    createdAt: Date;
    isExample: boolean;
  }[];
};

/** A live chapter thread sample for the homepage. */
export async function getMarginNotePreview(): Promise<MarginPreview | null> {
  try {
    const grouped = await prisma.comment.groupBy({
      by: ["chapterId"],
      _count: { _all: true },
      orderBy: { _count: { chapterId: "desc" } },
      take: 12,
    });
    if (!grouped.length) return null;

    for (const g of grouped) {
      if (g._count._all < 1) continue;
      const chapter = await prisma.chapter.findUnique({
        where: { id: g.chapterId },
        include: {
          book: true,
          comments: {
            where: { parentId: null },
            orderBy: { createdAt: "asc" },
            take: 3,
            include: { user: { select: { name: true, email: true } } },
          },
        },
      });
      if (!chapter?.comments.length) continue;

      const { isExampleNoteEmail } = await import("@/lib/examples");
      const notes = chapter.comments.map((c) => ({
        id: c.id,
        body: c.body,
        author: c.user.name || c.user.email || "Reader",
        createdAt: c.createdAt,
        isExample: isExampleNoteEmail(c.user.email),
      }));

      return {
        bookTitle: chapter.book.title,
        workId: chapter.book.openLibraryWorkId,
        chapterTitle: chapter.title,
        chapterId: chapter.id,
        noteCount: g._count._all,
        hasExamples: notes.some((n) => n.isExample),
        notes,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getSuggestedBooks(userId?: string | null, limit = 8) {
  try {
    if (userId) {
      const logs = await prisma.bookLog.findMany({
        where: { userId, status: { in: ["READING", "WANT_TO_READ"] } },
        include: { book: true },
        orderBy: { updatedAt: "desc" },
        take: limit,
      });
      if (logs.length) {
        return logs.map((l) => ({
          ...l.book,
          reason: l.status === "READING" ? "On your shelf" : "Want to read",
        }));
      }
    }

    const recent = await prisma.comment.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
      include: { chapter: { include: { book: true } } },
    });

    const seen = new Set<string>();
    const books: { book: (typeof recent)[0]["chapter"]["book"]; reason: string }[] = [];
    for (const c of recent) {
      const b = c.chapter.book;
      if (seen.has(b.id)) continue;
      seen.add(b.id);
      books.push({ book: b, reason: "Recently discussed" });
      if (books.length >= limit) break;
    }

    if (books.length >= Math.min(4, limit)) {
      return books.map(({ book, reason }) => ({ ...book, reason }));
    }

    const catalog = await getCatalogPicks(limit);
    for (const book of catalog) {
      if (seen.has(book.id)) continue;
      books.push({ book, reason: "Want to read pick" });
      seen.add(book.id);
      if (books.length >= limit) break;
    }

    return books.map(({ book, reason }) => ({ ...book, reason }));
  } catch {
    return getCatalogPicks(limit);
  }
}
