import { prisma } from "@/lib/prisma";

export type ActivityKind =
  | "started"
  | "finished"
  | "dnf"
  | "rated"
  | "shelved"
  | "goal";

const HOUR = 60 * 60 * 1000;
const STATUS_KINDS: ActivityKind[] = ["started", "finished", "dnf"];

/** Add a friend-feed entry. Never blocks the action that triggered it. */
export async function recordActivity(opts: {
  userId: string;
  kind: ActivityKind;
  bookId?: string | null;
  detail?: string;
}): Promise<void> {
  const { userId, kind, bookId = null, detail = "" } = opts;
  try {
    // A quick correction (Finished → Reading) replaces the mis-tap
    if (bookId && STATUS_KINDS.includes(kind)) {
      await prisma.activity.deleteMany({
        where: {
          userId,
          bookId,
          kind: { in: STATUS_KINDS },
          createdAt: { gte: new Date(Date.now() - HOUR / 6) },
        },
      });
    }

    // Re-rating or re-shelving updates the recent entry instead of stacking
    const recent = await prisma.activity.findFirst({
      where: {
        userId,
        kind,
        bookId,
        ...(kind === "shelved" ? { detail } : {}),
        createdAt: { gte: new Date(Date.now() - 12 * HOUR) },
      },
      select: { id: true },
    });

    if (recent) {
      await prisma.activity.update({
        where: { id: recent.id },
        data: { detail, createdAt: new Date() },
      });
    } else {
      await prisma.activity.create({
        data: { userId, kind, bookId, detail },
      });
    }
  } catch (error) {
    console.error("[activity]", error);
  }
}

export async function listFriendActivity(friendIds: string[], take = 30) {
  if (!friendIds.length) return [];
  return prisma.activity.findMany({
    where: { userId: { in: friendIds } },
    orderBy: { createdAt: "desc" },
    take,
    include: {
      user: { select: { id: true, name: true } },
      book: { select: { title: true, openLibraryWorkId: true } },
    },
  });
}
