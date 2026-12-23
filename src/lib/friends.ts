import { genresFromBook } from "@/lib/genres";
import { prisma } from "@/lib/prisma";

export type FriendStatus = "none" | "pending_out" | "pending_in" | "friends" | "self";

export async function getFriendship(
  viewerId: string | null | undefined,
  profileUserId: string
): Promise<{ status: FriendStatus; friendshipId: string | null }> {
  if (!viewerId) return { status: "none", friendshipId: null };
  if (viewerId === profileUserId) {
    return { status: "self", friendshipId: null };
  }

  const row = await prisma.friendship.findFirst({
    where: {
      OR: [
        { fromUserId: viewerId, toUserId: profileUserId },
        { fromUserId: profileUserId, toUserId: viewerId },
      ],
    },
    // If both sides ever sent a request, the accepted row wins
    orderBy: { status: "asc" },
  });

  if (!row) return { status: "none", friendshipId: null };
  const status: FriendStatus =
    row.status === "ACCEPTED"
      ? "friends"
      : row.fromUserId === viewerId
        ? "pending_out"
        : "pending_in";
  return { status, friendshipId: row.id };
}

export async function countPendingRequests(userId: string): Promise<number> {
  try {
    return await prisma.friendship.count({
      where: { toUserId: userId, status: "PENDING" },
    });
  } catch {
    return 0;
  }
}

export async function listAcceptedFriends(userId: string) {
  const rows = await prisma.friendship.findMany({
    where: {
      status: "ACCEPTED",
      OR: [{ fromUserId: userId }, { toUserId: userId }],
    },
    include: {
      fromUser: {
        select: {
          id: true,
          name: true,
          bio: true,
          image: true,
          favoriteBook: {
            select: {
              title: true,
              coverUrl: true,
              openLibraryWorkId: true,
            },
          },
        },
      },
      toUser: {
        select: {
          id: true,
          name: true,
          bio: true,
          image: true,
          favoriteBook: {
            select: {
              title: true,
              coverUrl: true,
              openLibraryWorkId: true,
            },
          },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return rows.map((row) =>
    row.fromUserId === userId ? row.toUser : row.fromUser
  );
}

/** `canSee` decides whether to load shelves-derived sections at all. */
export async function getReaderProfile(
  userId: string,
  { canSee }: { canSee: boolean }
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      bio: true,
      image: true,
      createdAt: true,
      favoriteGenre: true,
      favoriteBook: {
        select: {
          id: true,
          title: true,
          authors: true,
          coverUrl: true,
          openLibraryWorkId: true,
          subjects: true,
        },
      },
      _count: {
        select: { comments: true, bookLogs: true },
      },
    },
  });

  if (!user) return null;
  if (!canSee) {
    return {
      user,
      reading: null,
      recentComments: [],
      cheerCount: 0,
      likesToTalkAbout: [],
      commentThemes: [],
    };
  }

  const [reading, recentComments, cheerCount, topCommentBooks] =
    await Promise.all([
      prisma.bookLog.findFirst({
        where: { userId, status: "READING" },
        orderBy: { updatedAt: "desc" },
        include: {
          book: {
            select: {
              id: true,
              title: true,
              authors: true,
              coverUrl: true,
              openLibraryWorkId: true,
            },
          },
          currentChapter: { select: { title: true, index: true } },
        },
      }),
      prisma.comment.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 5,
        include: {
          chapter: {
            select: {
              title: true,
              book: {
                select: {
                  title: true,
                  openLibraryWorkId: true,
                  subjects: true,
                },
              },
            },
          },
        },
      }),
      prisma.profileCheer.count({ where: { toUserId: userId } }),
      prisma.comment.groupBy({
        by: ["chapterId"],
        where: { userId },
        _count: { _all: true },
        orderBy: { _count: { chapterId: "desc" } },
        take: 12,
      }),
    ]);

  const chapterIds = topCommentBooks.map((g) => g.chapterId);
  const chapters = chapterIds.length
    ? await prisma.chapter.findMany({
        where: { id: { in: chapterIds } },
        select: {
          id: true,
          book: { select: { id: true, title: true, subjects: true, openLibraryWorkId: true } },
        },
      })
    : [];

  const bookNoteCounts = new Map<
    string,
    { title: string; workId: string; subjects: string | null; count: number }
  >();
  for (const g of topCommentBooks) {
    const ch = chapters.find((c) => c.id === g.chapterId);
    if (!ch) continue;
    const prev = bookNoteCounts.get(ch.book.id);
    const next = (prev?.count || 0) + g._count._all;
    bookNoteCounts.set(ch.book.id, {
      title: ch.book.title,
      workId: ch.book.openLibraryWorkId,
      subjects: ch.book.subjects,
      count: next,
    });
  }

  const likesToTalkAbout = [...bookNoteCounts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);

  const themeTally = new Map<string, number>();
  for (const item of likesToTalkAbout) {
    for (const g of genresFromBook({ subjects: item.subjects })) {
      themeTally.set(g, (themeTally.get(g) || 0) + item.count);
    }
  }
  const commentThemes = [...themeTally.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([label]) => label);

  return {
    user,
    reading,
    recentComments,
    cheerCount,
    likesToTalkAbout,
    commentThemes,
  };
}

export async function searchReaders(query: string, excludeUserId?: string) {
  const q = query.trim();
  if (q.length < 2) return [];

  const people = await prisma.user.findMany({
    where: {
      AND: [
        excludeUserId ? { id: { not: excludeUserId } } : {},
        {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { bio: { contains: q, mode: "insensitive" } },
          ],
        },
        // Skip seed bot accounts from friend search
        { NOT: { email: { endsWith: "@breakfast.club" } } },
      ],
    },
    select: {
      id: true,
      name: true,
      bio: true,
      image: true,
      favoriteBook: {
        select: { title: true, coverUrl: true, openLibraryWorkId: true },
      },
    },
    take: 12,
    orderBy: { createdAt: "desc" },
  });

  if (!excludeUserId || !people.length) {
    return people.map((p) => ({
      ...p,
      friendStatus: "none" as FriendStatus,
      friendshipId: null as string | null,
    }));
  }

  const ids = people.map((p) => p.id);
  const rows = await prisma.friendship.findMany({
    where: {
      OR: [
        { fromUserId: excludeUserId, toUserId: { in: ids } },
        { fromUserId: { in: ids }, toUserId: excludeUserId },
      ],
    },
  });

  const metaById = new Map<
    string,
    { friendStatus: FriendStatus; friendshipId: string | null }
  >();
  for (const row of rows) {
    const other =
      row.fromUserId === excludeUserId ? row.toUserId : row.fromUserId;
    let friendStatus: FriendStatus = "none";
    if (row.status === "ACCEPTED") friendStatus = "friends";
    else if (row.fromUserId === excludeUserId) friendStatus = "pending_out";
    else friendStatus = "pending_in";
    metaById.set(other, { friendStatus, friendshipId: row.id });
  }

  return people.map((p) => {
    const meta = metaById.get(p.id);
    return {
      ...p,
      friendStatus: meta?.friendStatus || ("none" as FriendStatus),
      friendshipId: meta?.friendshipId || null,
    };
  });
}
