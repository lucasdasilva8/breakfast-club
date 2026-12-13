import { prisma } from "@/lib/prisma";
import { estimateChapterCount, fetchWork } from "@/lib/openlibrary";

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
      !existing.coverUrl;
    if (!needsMeta) return existing;

    const work = await fetchWork(workId);
    if (!work) return existing;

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

export async function getCatalogPicks(limit = 12) {
  try {
    const books = await prisma.book.findMany({
      orderBy: { createdAt: "desc" },
      take: Math.max(limit * 3, 24),
    });
    // Light shuffle so the shelf feels fresh each load
    for (let i = books.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [books[i], books[j]] = [books[j], books[i]];
    }
    return books.slice(0, limit).map((book) => ({
      ...book,
      reason: "Want to read pick",
    }));
  } catch {
    return [];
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
