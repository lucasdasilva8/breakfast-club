"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recordActivity } from "@/lib/activity";
import { auth } from "@/lib/auth";
import { ensurePageCount } from "@/lib/books";
import { CLUB_CATEGORIES } from "@/lib/genres";
import { prisma } from "@/lib/prisma";
import { cleanPublicName, sanitizeUserText } from "@/lib/security";
import { BOOK_LOG_STATUSES, type BookLogStatus } from "@/lib/types";

const ID_RE = /^[a-zA-Z0-9_-]{6,128}$/;

function validId(value: string | null | undefined): value is string {
  return !!value && ID_RE.test(value);
}

const LOCATIONS = new Set(["BEGINNING", "MIDDLE", "END"]);

export async function createComment(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const body = sanitizeUserText(formData.get("body")?.toString() || "", 4000);
  const chapterId = formData.get("chapterId")?.toString();
  const parentId = formData.get("parentId")?.toString() || null;
  const workId = formData.get("workId")?.toString();
  const locationRaw = formData.get("location")?.toString().toUpperCase() || "";
  const location = LOCATIONS.has(locationRaw) ? locationRaw : "";
  const quote = sanitizeUserText(formData.get("quote")?.toString() || "", 280);

  if (!body || !validId(chapterId)) return;
  if (parentId && !validId(parentId)) return;

  await prisma.comment.create({
    data: {
      body,
      chapterId,
      userId: session.user.id,
      parentId,
      location: parentId ? "" : location,
      quote: parentId ? "" : quote,
    },
  });

  if (workId) {
    revalidatePath(`/books/${workId}`);
    revalidatePath(`/books/${workId}/chapters/${chapterId}`);
  }
  revalidatePath("/");
}

export async function deleteComment(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const commentId = formData.get("commentId")?.toString();
  const workId = formData.get("workId")?.toString();
  const chapterId = formData.get("chapterId")?.toString();
  if (!validId(commentId)) return;

  const comment = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!comment || comment.userId !== session.user.id) return;

  await prisma.comment.delete({ where: { id: commentId } });

  if (workId && chapterId) {
    revalidatePath(`/books/${workId}/chapters/${chapterId}`);
    revalidatePath(`/books/${workId}`);
  }
  revalidatePath("/");
}

export async function upsertBookLog(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const bookId = formData.get("bookId")?.toString();
  const workId = formData.get("workId")?.toString();
  const status = formData.get("status")?.toString() as BookLogStatus | undefined;
  const chapterId = formData.get("chapterId")?.toString() || null;

  if (!validId(bookId) || !status) return;
  if (!BOOK_LOG_STATUSES.some((s) => s.value === status)) return;
  if (chapterId && !validId(chapterId)) return;

  const userId = session.user.id;
  const key = { userId_bookId: { userId, bookId } };
  const prev = await prisma.bookLog.findUnique({ where: key });
  const now = new Date();
  // Status changes only fill blank dates; readers edit dates themselves
  const startedAt = prev?.startedAt ?? (status === "READING" ? now : null);
  const finishedAt = prev?.finishedAt ?? (status === "FINISHED" ? now : null);

  await prisma.bookLog.upsert({
    where: key,
    create: {
      userId,
      bookId,
      status,
      currentChapterId: status === "READING" ? chapterId : null,
      startedAt,
      finishedAt,
    },
    update: {
      status,
      currentChapterId:
        status === "WANT_TO_READ" ? null : (chapterId ?? undefined),
      startedAt,
      finishedAt,
    },
  });

  if (prev?.status !== status) {
    await recordActivity({
      userId,
      bookId,
      kind:
        status === "READING"
          ? "started"
          : status === "FINISHED"
            ? "finished"
            : status === "DNF"
              ? "dnf"
              : "shelved",
      detail: status === "WANT_TO_READ" ? "Want to read" : "",
    });
    if (status === "FINISHED") {
      const book = await prisma.book.findUnique({ where: { id: bookId } });
      if (book) await ensurePageCount(book);
    }
  }

  if (workId) revalidatePath(`/books/${workId}`);
  revalidatePath("/library");
  revalidatePath("/me");
  revalidatePath(`/readers/${userId}`);
  revalidatePath("/");
}

/** One-tap wishlist from browse cards (ensures the book exists first). */
export async function addToWishlist(workId: string): Promise<{
  ok: boolean;
  message?: string;
  needsLogin?: boolean;
}> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, needsLogin: true, message: "Sign in to save books." };
  }
  if (!workId || workId.length < 3 || workId.length > 64) {
    return { ok: false, message: "Bad book." };
  }

  const { ensureBook } = await import("@/lib/books");
  const book = await ensureBook(workId);
  if (!book) {
    return { ok: false, message: "Couldn’t add that book." };
  }

  const existing = await prisma.bookLog.findUnique({
    where: {
      userId_bookId: { userId: session.user.id, bookId: book.id },
    },
    select: { status: true },
  });

  if (existing?.status === "WANT_TO_READ") {
    return { ok: true, message: "Already on your wishlist." };
  }
  if (existing) {
    return { ok: true, message: "Already on your shelf." };
  }

  await prisma.bookLog.create({
    data: {
      userId: session.user.id,
      bookId: book.id,
      status: "WANT_TO_READ",
    },
  });
  await recordActivity({
    userId: session.user.id,
    bookId: book.id,
    kind: "shelved",
    detail: "Want to read",
  });

  revalidatePath(`/books/${workId}`);
  revalidatePath("/library");
  revalidatePath("/");
  return { ok: true, message: "Added to wishlist." };
}

export async function setCurrentChapter(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const bookId = formData.get("bookId")?.toString();
  const chapterId = formData.get("chapterId")?.toString();
  const workId = formData.get("workId")?.toString();

  if (!validId(bookId) || !validId(chapterId)) return;

  const key = { userId_bookId: { userId: session.user.id, bookId } };
  const prev = await prisma.bookLog.findUnique({ where: key });
  const startedAt = prev?.startedAt ?? new Date();
  await prisma.bookLog.upsert({
    where: key,
    create: {
      userId: session.user.id,
      bookId,
      status: "READING",
      currentChapterId: chapterId,
      startedAt,
    },
    update: {
      status: "READING",
      currentChapterId: chapterId,
      startedAt,
    },
  });
  if (prev?.status !== "READING") {
    await recordActivity({ userId: session.user.id, bookId, kind: "started" });
  }

  await notifyBuddyChapterReached({
    readerId: session.user.id,
    bookId,
    chapterId,
  });

  if (workId) {
    revalidatePath(`/books/${workId}`);
    revalidatePath(`/books/${workId}/chapters/${chapterId}`);
  }
  revalidatePath("/library");
  revalidatePath("/me");
  revalidatePath("/");
}

async function notifyBuddyChapterReached(opts: {
  readerId: string;
  bookId: string;
  chapterId: string;
}) {
  const memberships = await prisma.buddyMember.findMany({
    where: { userId: opts.readerId },
    include: {
      invite: { include: { members: true, host: true, book: true } },
    },
  });
  const relevant = memberships.filter((m) => m.invite.bookId === opts.bookId);
  if (!relevant.length) {
    // Also check if reader is host of an invite for this book
    const hosted = await prisma.buddyInvite.findMany({
      where: { hostId: opts.readerId, bookId: opts.bookId },
      include: { members: true, book: true },
    });
    for (const invite of hosted) {
      await pingBuddiesForChapter({
        inviteId: invite.id,
        hostId: invite.hostId,
        memberIds: invite.members.map((m) => m.userId),
        readerId: opts.readerId,
        bookId: opts.bookId,
        chapterId: opts.chapterId,
        bookTitle: invite.book.title,
      });
    }
    return;
  }

  for (const m of relevant) {
    await pingBuddiesForChapter({
      inviteId: m.invite.id,
      hostId: m.invite.hostId,
      memberIds: m.invite.members.map((x) => x.userId),
      readerId: opts.readerId,
      bookId: opts.bookId,
      chapterId: opts.chapterId,
      bookTitle: m.invite.book.title,
    });
  }
}

async function pingBuddiesForChapter(opts: {
  inviteId: string;
  hostId: string;
  memberIds: string[];
  readerId: string;
  bookId: string;
  chapterId: string;
  bookTitle: string;
}) {
  const chapter = await prisma.chapter.findUnique({
    where: { id: opts.chapterId },
  });
  if (!chapter) return;

  const commenters = await prisma.comment.findMany({
    where: { chapterId: opts.chapterId },
    select: { userId: true },
    distinct: ["userId"],
  });
  const commenterIds = new Set(commenters.map((c) => c.userId));

  const circle = new Set<string>([opts.hostId, ...opts.memberIds]);
  circle.delete(opts.readerId);

  const reader = await prisma.user.findUnique({
    where: { id: opts.readerId },
    select: { name: true },
  });
  const readerName = reader?.name || "A buddy";

  for (const userId of circle) {
    if (!commenterIds.has(userId)) continue;
    await prisma.notification.create({
      data: {
        userId,
        fromUserId: opts.readerId,
        bookId: opts.bookId,
        chapterId: opts.chapterId,
        kind: "buddy_chapter",
        message: `${readerName} reached ${chapter.title} of ${opts.bookTitle} — a chapter you left notes on.`,
      },
    });
  }
}

export async function createForum(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const name = sanitizeUserText(formData.get("name")?.toString() || "", 80);
  const description = sanitizeUserText(
    formData.get("description")?.toString() || "",
    400
  );
  const genre = sanitizeUserText(
    formData.get("genre")?.toString() || "General",
    40
  );
  if (!name || !description) return;

  const { slugify } = await import("@/lib/forums");
  let slug = slugify(name);
  if (!slug) return;

  const existing = await prisma.forum.findUnique({ where: { slug } });
  if (existing) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  }

  await prisma.forum.create({
    data: {
      name,
      description,
      genre: genre || "General",
      slug,
      createdById: session.user.id,
    },
  });

  revalidatePath("/forums");
  redirect(`/forums/${slug}`);
}

export async function createForumPost(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const forumId = formData.get("forumId")?.toString();
  const slug = formData.get("slug")?.toString();
  const title = sanitizeUserText(formData.get("title")?.toString() || "", 160);
  const body = sanitizeUserText(formData.get("body")?.toString() || "", 8000);

  if (!validId(forumId) || !title || !body) return;

  const post = await prisma.forumPost.create({
    data: {
      forumId,
      userId: session.user.id,
      title,
      body,
    },
  });

  revalidatePath("/forums");
  if (slug) {
    revalidatePath(`/forums/${slug}`);
    revalidatePath(`/forums/${slug}/posts/${post.id}`);
    redirect(`/forums/${slug}/posts/${post.id}`);
  }
}

export async function rateBook(
  formData: FormData
): Promise<{ ok: boolean; message?: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, message: "Sign in to rate." };
  }

  const bookId = formData.get("bookId")?.toString();
  const workId = formData.get("workId")?.toString();
  const stars = Number(formData.get("stars"));

  if (!validId(bookId) || !Number.isInteger(stars) || stars < 1 || stars > 5) {
    return { ok: false, message: "Couldn’t save that rating." };
  }

  try {
    await prisma.bookRating.upsert({
      where: {
        userId_bookId: { userId: session.user.id, bookId },
      },
      create: {
        userId: session.user.id,
        bookId,
        stars,
      },
      update: { stars },
    });
  } catch {
    return {
      ok: false,
      message: "Rating didn’t save — try again in a moment.",
    };
  }
  await recordActivity({
    userId: session.user.id,
    bookId,
    kind: "rated",
    detail: String(stars),
  });

  if (workId) revalidatePath(`/books/${workId}`);
  revalidatePath("/");
  revalidatePath("/suggest");
  revalidatePath("/me");
  return { ok: true };
}

export async function suggestBook(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const bookId = formData.get("bookId")?.toString();
  const workId = formData.get("workId")?.toString();
  const note = sanitizeUserText(formData.get("note")?.toString() || "", 280);

  if (!validId(bookId)) return;

  await prisma.bookSuggestion.upsert({
    where: {
      userId_bookId: { userId: session.user.id, bookId },
    },
    create: {
      userId: session.user.id,
      bookId,
      note,
    },
    update: { note },
  });

  if (workId) revalidatePath(`/books/${workId}`);
  revalidatePath("/");
  revalidatePath("/suggest");
}

export async function createForumComment(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const postId = formData.get("postId")?.toString();
  const slug = formData.get("slug")?.toString();
  const body = sanitizeUserText(formData.get("body")?.toString() || "", 4000);
  const parentId = formData.get("parentId")?.toString() || null;

  if (!validId(postId) || !body) return;
  if (parentId && !validId(parentId)) return;

  await prisma.forumComment.create({
    data: {
      postId,
      userId: session.user.id,
      body,
      parentId,
    },
  });

  revalidatePath("/forums");
  if (slug) {
    revalidatePath(`/forums/${slug}`);
    revalidatePath(`/forums/${slug}/posts/${postId}`);
  }
}

export async function resizeChapters(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const bookId = formData.get("bookId")?.toString();
  const workId = formData.get("workId")?.toString();
  const count = Number(formData.get("chapterCount"));
  if (!validId(bookId) || !Number.isInteger(count) || count < 1 || count > 120) {
    return;
  }

  const book = await prisma.book.findUnique({
    where: { id: bookId },
    include: { chapters: { orderBy: { index: "asc" } } },
  });
  if (!book) return;

  const current = book.chapters.length;
  if (count > current) {
    await prisma.chapter.createMany({
      data: Array.from({ length: count - current }, (_, i) => ({
        bookId,
        index: current + i + 1,
        title: `Chapter ${current + i + 1}`,
      })),
    });
  } else if (count < current) {
    const trailing = book.chapters.filter((c) => c.index > count);
    for (const ch of trailing) {
      const notes = await prisma.comment.count({ where: { chapterId: ch.id } });
      if (notes > 0) continue; // never delete chapters with conversation
      await prisma.chapter.delete({ where: { id: ch.id } });
    }
  }

  const finalCount = await prisma.chapter.count({ where: { bookId } });
  await prisma.book.update({
    where: { id: bookId },
    data: { chapterCount: finalCount, chaptersCustom: true },
  });

  if (workId) revalidatePath(`/books/${workId}`);
}

export async function renameChapters(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const bookId = formData.get("bookId")?.toString();
  const workId = formData.get("workId")?.toString();
  const raw = formData.get("titles")?.toString() || "";
  if (!validId(bookId) || !raw.trim()) return;

  const titles = raw
    .split("\n")
    .map((line) => sanitizeUserText(line, 120))
    .filter(Boolean)
    .slice(0, 120);
  if (!titles.length) return;

  const book = await prisma.book.findUnique({
    where: { id: bookId },
    include: { chapters: { orderBy: { index: "asc" } } },
  });
  if (!book) return;

  // Grow list if user pasted more titles than chapters exist.
  if (titles.length > book.chapters.length) {
    await prisma.chapter.createMany({
      data: Array.from(
        { length: titles.length - book.chapters.length },
        (_, i) => ({
          bookId,
          index: book.chapters.length + i + 1,
          title: `Chapter ${book.chapters.length + i + 1}`,
        })
      ),
    });
  }

  const chapters = await prisma.chapter.findMany({
    where: { bookId },
    orderBy: { index: "asc" },
  });

  for (let i = 0; i < titles.length && i < chapters.length; i += 1) {
    await prisma.chapter.update({
      where: { id: chapters[i].id },
      data: { title: titles[i] },
    });
  }

  await prisma.book.update({
    where: { id: bookId },
    data: {
      chapterCount: chapters.length,
      chaptersCustom: true,
    },
  });

  if (workId) revalidatePath(`/books/${workId}`);
}

export async function createBuddyInvite(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const bookId = formData.get("bookId")?.toString();
  const workId = formData.get("workId")?.toString();
  if (!validId(bookId)) return;

  const existing = await prisma.buddyInvite.findFirst({
    where: { bookId, hostId: session.user.id },
    orderBy: { createdAt: "desc" },
  });
  if (existing) {
    if (workId) redirect(`/books/${workId}?buddy=${existing.token}`);
    return;
  }

  const token = `br_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const invite = await prisma.buddyInvite.create({
    data: {
      token,
      bookId,
      hostId: session.user.id,
      members: {
        create: { userId: session.user.id },
      },
    },
  });

  if (workId) redirect(`/books/${workId}?buddy=${invite.token}`);
}

export async function joinBuddyInvite(formData: FormData): Promise<void> {
  const token = formData.get("token")?.toString() || "";
  const session = await auth();
  if (!session?.user?.id) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/buddy/${token}`)}`);
  }

  const userId = session.user.id;
  if (!/^br_[a-z0-9]{10,32}$/i.test(token)) return;

  const invite = await prisma.buddyInvite.findUnique({
    where: { token },
    include: { book: true },
  });
  if (!invite) return;

  await prisma.buddyMember.upsert({
    where: {
      inviteId_userId: { inviteId: invite.id, userId },
    },
    create: { inviteId: invite.id, userId },
    update: {},
  });

  // Put the book on their shelf if missing.
  await prisma.bookLog.upsert({
    where: {
      userId_bookId: { userId, bookId: invite.bookId },
    },
    create: {
      userId,
      bookId: invite.bookId,
      status: "WANT_TO_READ",
    },
    update: {},
  });

  redirect(`/books/${invite.book.openLibraryWorkId}`);
}

export async function markNotificationsRead(): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;
  await prisma.notification.updateMany({
    where: { userId: session.user.id, read: false },
    data: { read: true },
  });
  revalidatePath("/me");
}

export async function importShelfCsv(formData: FormData): Promise<{
  imported: number;
  skipped: number;
  message: string;
}> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { imported: 0, skipped: 0, message: "Sign in to import." };
  }

  const file = formData.get("csv");
  if (!(file instanceof File)) {
    return { imported: 0, skipped: 0, message: "Choose a CSV file first." };
  }
  if (file.size > 2_000_000) {
    return { imported: 0, skipped: 0, message: "CSV is too large (2MB max)." };
  }

  const text = await file.text();
  const { parseShelfCsv } = await import("@/lib/csv-import");
  const rows = parseShelfCsv(text).slice(0, 200);
  if (!rows.length) {
    return {
      imported: 0,
      skipped: 0,
      message: "No readable rows — export from Goodreads or StoryGraph as CSV.",
    };
  }

  const { searchBooks, workIdFromKey, coverUrlFromId, estimateChapterCount } =
    await import("@/lib/openlibrary");
  const { ensureBook } = await import("@/lib/books");

  let imported = 0;
  let skipped = 0;

  for (const row of rows) {
    try {
      const docs = await searchBooks(
        `${row.title} ${row.authors}`.trim(),
        3
      ).catch(() => []);
      const doc = docs[0];
      if (!doc?.key) {
        skipped += 1;
        continue;
      }
      const workId = workIdFromKey(doc.key);
      const book = await ensureBook(
        workId,
        doc.number_of_pages_median
          ? estimateChapterCount(doc.number_of_pages_median)
          : undefined
      );
      if (!book) {
        skipped += 1;
        continue;
      }

      if (!book.coverUrl && doc.cover_i) {
        await prisma.book.update({
          where: { id: book.id },
          data: { coverUrl: coverUrlFromId(doc.cover_i, "L") },
        });
      }
      if (book.pageCount == null && doc.number_of_pages_median) {
        await prisma.book.update({
          where: { id: book.id },
          data: { pageCount: doc.number_of_pages_median },
        });
      }

      // No dates on import: stamping today would inflate this year’s goal
      await prisma.bookLog.upsert({
        where: {
          userId_bookId: { userId, bookId: book.id },
        },
        create: { userId, bookId: book.id, status: row.shelf },
        update: { status: row.shelf },
      });
      imported += 1;
      await new Promise((r) => setTimeout(r, 120));
    } catch {
      skipped += 1;
    }
  }

  revalidatePath("/library");
  revalidatePath("/");
  return {
    imported,
    skipped,
    message: `Imported ${imported} title${imported === 1 ? "" : "s"}${
      skipped ? `, skipped ${skipped}` : ""
    }.`,
  };
}

export async function updateReaderProfile(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const bio = sanitizeUserText(formData.get("bio")?.toString() || "", 160);
  const favoriteWorkId = formData.get("favoriteWorkId")?.toString().trim() || "";
  const clearFavorite = formData.get("clearFavorite")?.toString() === "1";
  const genre = formData.get("favoriteGenre")?.toString();
  const favoriteGenre =
    genre === "" || CLUB_CATEGORIES.some((c) => c === genre) ? genre : undefined;
  const visibility = formData.get("profileVisibility")?.toString();
  const profileVisibility =
    visibility === "public" || visibility === "friends" ? visibility : undefined;

  let favoriteBookId: string | null | undefined = undefined;
  if (clearFavorite) {
    favoriteBookId = null;
  } else if (favoriteWorkId) {
    const book = await prisma.book.findUnique({
      where: { openLibraryWorkId: favoriteWorkId },
      select: { id: true },
    });
    if (book) {
      const onShelf = await prisma.bookLog.findUnique({
        where: {
          userId_bookId: { userId: session.user.id, bookId: book.id },
        },
        select: { id: true },
      });
      if (onShelf) favoriteBookId = book.id;
    }
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      bio,
      ...(favoriteBookId !== undefined ? { favoriteBookId } : {}),
      ...(favoriteGenre !== undefined ? { favoriteGenre } : {}),
      ...(profileVisibility ? { profileVisibility } : {}),
    },
  });

  revalidatePath("/me");
  revalidatePath(`/readers/${session.user.id}`);
  revalidatePath(`/readers/${session.user.id}/stats`);
  revalidatePath("/friends");
}

export async function sendFriendRequest(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const toUserId = formData.get("toUserId")?.toString();
  if (!validId(toUserId) || toUserId === session.user.id) return;

  const existing = await prisma.friendship.findFirst({
    where: {
      OR: [
        { fromUserId: session.user.id, toUserId },
        { fromUserId: toUserId, toUserId: session.user.id },
      ],
    },
  });

  if (existing) {
    // They already sent us a request — accepting by adding back
    if (existing.status === "PENDING" && existing.toUserId === session.user.id) {
      await prisma.friendship.update({
        where: { id: existing.id },
        data: { status: "ACCEPTED" },
      });
      await prisma.notification.create({
        data: {
          userId: existing.fromUserId,
          fromUserId: session.user.id,
          kind: "friend_accept",
          message: `${session.user.name || "A reader"} accepted your friend request.`,
        },
      });
    }
    // Already friends or we already sent — no-op
  } else {
    await prisma.friendship.create({
      data: {
        fromUserId: session.user.id,
        toUserId,
        status: "PENDING",
      },
    });

    const from = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { name: true },
    });
    await prisma.notification.create({
      data: {
        userId: toUserId,
        fromUserId: session.user.id,
        kind: "friend_request",
        message: `${from?.name || "Someone"} wants to be friends on Breakfast Club.`,
      },
    });
  }

  revalidatePath("/", "layout");
}

export async function respondFriendRequest(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const friendshipId = formData.get("friendshipId")?.toString();
  const decision = formData.get("decision")?.toString();
  if (!validId(friendshipId) || !["accept", "decline"].includes(decision || "")) {
    return;
  }

  const row = await prisma.friendship.findUnique({ where: { id: friendshipId } });
  if (!row || row.toUserId !== session.user.id || row.status !== "PENDING") return;

  if (decision === "accept") {
    await prisma.friendship.update({
      where: { id: friendshipId },
      data: { status: "ACCEPTED" },
    });
    await prisma.notification.create({
      data: {
        userId: row.fromUserId,
        fromUserId: session.user.id,
        kind: "friend_accept",
        message: `${session.user.name || "A reader"} accepted your friend request.`,
      },
    });
  } else {
    await prisma.friendship.delete({ where: { id: friendshipId } });
  }

  revalidatePath("/", "layout");
}

/** Cancel an outgoing pending friend request. */
export async function cancelFriendRequest(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const friendshipId = formData.get("friendshipId")?.toString();
  if (!validId(friendshipId)) return;

  const row = await prisma.friendship.findUnique({ where: { id: friendshipId } });
  if (
    !row ||
    row.fromUserId !== session.user.id ||
    row.status !== "PENDING"
  ) {
    return;
  }

  await prisma.friendship.delete({ where: { id: friendshipId } });
  revalidatePath("/", "layout");
}

export async function removeFriend(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const friendId = formData.get("friendId")?.toString();
  if (!validId(friendId)) return;

  await prisma.friendship.deleteMany({
    where: {
      status: "ACCEPTED",
      OR: [
        { fromUserId: session.user.id, toUserId: friendId },
        { fromUserId: friendId, toUserId: session.user.id },
      ],
    },
  });
  revalidatePath("/", "layout");
}

export async function cheerCurrentRead(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const toUserId = formData.get("toUserId")?.toString();
  const bookId = formData.get("bookId")?.toString();
  if (!validId(toUserId) || !validId(bookId) || toUserId === session.user.id) {
    return;
  }

  const friends = await prisma.friendship.findFirst({
    where: {
      status: "ACCEPTED",
      OR: [
        { fromUserId: session.user.id, toUserId },
        { fromUserId: toUserId, toUserId: session.user.id },
      ],
    },
  });
  if (!friends) return;

  const reading = await prisma.bookLog.findFirst({
    where: { userId: toUserId, bookId, status: "READING" },
  });
  if (!reading) return;

  await prisma.profileCheer.upsert({
    where: {
      fromUserId_toUserId_bookId: {
        fromUserId: session.user.id,
        toUserId,
        bookId,
      },
    },
    create: {
      fromUserId: session.user.id,
      toUserId,
      bookId,
    },
    update: {},
  });

  const book = await prisma.book.findUnique({
    where: { id: bookId },
    select: { title: true, openLibraryWorkId: true },
  });

  await prisma.notification.create({
    data: {
      userId: toUserId,
      fromUserId: session.user.id,
      bookId,
      kind: "profile_cheer",
      message: `${session.user.name || "A friend"} cheered your read of ${book?.title || "a book"}.`,
    },
  });

  revalidatePath(`/readers/${toUserId}`);
  revalidatePath("/me");
}

const PLAYER_KEY_RE = /^[a-zA-Z0-9_-]{8,80}$/;

export async function loadDailyPlay(
  playerKey: string,
  opts?: { includeLeaderboard?: boolean }
): Promise<{
  answers: {
    promptIndex: number;
    answerRaw: string;
    points: number;
    tier: string;
  }[];
  totalScore: number;
  finished: boolean;
  displayName: string | null;
  leaderboard: {
    displayName: string;
    totalScore: number;
    playerKey: string;
  }[];
  /** Shelfle calendar date the server used — client should reload if this ≠ props.date */
  date: string;
}> {
  const empty = {
    answers: [] as {
      promptIndex: number;
      answerRaw: string;
      points: number;
      tier: string;
    }[],
    totalScore: 0,
    finished: false,
    displayName: null as string | null,
    leaderboard: [] as {
      displayName: string;
      totalScore: number;
      playerKey: string;
    }[],
    date: "",
  };
  if (!PLAYER_KEY_RE.test(playerKey)) {
    return empty;
  }
  const { getDailyScores, getPlayState, todayShelfleDate } = await import(
    "@/lib/daily-game"
  );
  const date = todayShelfleDate();
  const wantBoard = Boolean(opts?.includeLeaderboard);
  const [play, leaderboard] = await Promise.all([
    getPlayState(date, playerKey),
    wantBoard ? getDailyScores(date, 80) : Promise.resolve([]),
  ]);
  if (!play) {
    return { ...empty, leaderboard, date };
  }
  return {
    answers: play.answers.map((a) => ({
      promptIndex: a.promptIndex,
      answerRaw: a.answerRaw,
      points: a.points,
      tier: a.tier,
    })),
    totalScore: play.totalScore,
    finished: play.finished,
    displayName: play.displayName,
    leaderboard,
    date,
  };
}

/** Lazy “what you could’ve said” catalogs — kept off the first /daily paint. */
export async function loadShelfleCatalogs() {
  const { catalogsForDate, ensureShelfleDay, todayShelfleDate } = await import(
    "@/lib/daily-game"
  );
  const day = await ensureShelfleDay(todayShelfleDate());
  return catalogsForDate(day.date, day.promptIds, day.answerBanksJson);
}

export async function submitDailyAnswer(formData: FormData): Promise<{
  ok: boolean;
  message?: string;
  points?: number;
  tier?: string;
  tierLabel?: string;
  matchedTitle?: string | null;
  autocorrected?: boolean;
  typed?: string | null;
  source?: string;
  totalScore?: number;
  finished?: boolean;
  promptIndex?: number;
  /** True when the answer wasn’t accepted and the player should try again. */
  retry?: boolean;
}> {
  const playerKey = formData.get("playerKey")?.toString() || "";
  const nameCheck = cleanPublicName(
    formData.get("displayName")?.toString() || "Reader",
    24,
    "Reader"
  );
  if (!nameCheck.ok) {
    return { ok: false, message: nameCheck.message };
  }
  const displayName = nameCheck.value;
  const promptIndex = Number(formData.get("promptIndex"));
  const timedOut =
    formData.get("timedOut")?.toString() === "1" ||
    formData.get("timedOut")?.toString() === "true";
  let answerRaw = sanitizeUserText(formData.get("answer")?.toString() || "", 80);
  if (timedOut && answerRaw.length < 2) {
    answerRaw = "timed out";
  }

  if (!PLAYER_KEY_RE.test(playerKey)) {
    return { ok: false, message: "Missing player key — refresh and try again." };
  }
  if (
    !Number.isInteger(promptIndex) ||
    promptIndex < 0 ||
    promptIndex >= 7
  ) {
    return { ok: false, message: "Bad question." };
  }
  if (!answerRaw || answerRaw.length < 2) {
    return { ok: false, message: "Give a little more than that." };
  }

  const {
    DAILY_PROMPT_COUNT,
    ensureShelfleDay,
    normalizeAnswer,
    promptDefForDaily,
    scoreMatched,
    todayShelfleDate,
    tierLabel,
  } = await import("@/lib/daily-game");
  const { validateShelfleAnswer } = await import("@/lib/shelfle");
  const date = todayShelfleDate();
  const day = await ensureShelfleDay(date);
  const prompts = day.prompts;
  if (!prompts[promptIndex]) {
    return { ok: false, message: "That prompt isn’t available today." };
  }

  // Prefer the day's locked answer bank (fast, stable) over live bank module
  const def = promptDefForDaily(
    date,
    promptIndex,
    day.promptIds,
    day.answerBanksJson
  );
  if (!def) {
    return { ok: false, message: "That prompt isn’t available today." };
  }

  const answerNorm = normalizeAnswer(answerRaw);
  if (answerNorm.length < 2) {
    return { ok: false, message: "Try a clearer answer." };
  }

  let play = await prisma.dailyPlay.findUnique({
    where: { date_playerKey: { date, playerKey } },
    include: { answers: true },
  });

  if (play?.finished) {
    return { ok: false, message: "You already finished today’s Shelfle." };
  }

  if (play?.answers.some((a) => a.promptIndex === promptIndex)) {
    return { ok: false, message: "You already answered this one." };
  }

  // Must answer in order
  const answered = new Set(play?.answers.map((a) => a.promptIndex) || []);
  if (promptIndex !== answered.size) {
    return { ok: false, message: "Answer the current question first." };
  }

  if (!play) {
    play = await prisma.dailyPlay.create({
      data: { date, playerKey, displayName },
      include: { answers: true },
    });
  } else if (displayName && displayName !== play.displayName) {
    play = await prisma.dailyPlay.update({
      where: { id: play.id },
      data: { displayName },
      include: { answers: true },
    });
  }

  // The "timed out" placeholder must never be looked up as a title
  const resolved =
    answerRaw === "timed out"
      ? null
      : await validateShelfleAnswer(def, answerRaw);

  // Misshelved is not a successful pull — keep the same prompt until time runs out
  if (!resolved && !timedOut) {
    const { isShortOfTitle } = await import("@/lib/shelfle-coverage");
    return {
      ok: false,
      retry: true,
      message: isShortOfTitle(def, answerRaw)
        ? "Say more of the title."
        : "Not on this shelf — try another title.",
      promptIndex,
    };
  }

  const scored = resolved
    ? scoreMatched(resolved.tier, promptIndex)
    : { tier: "common" as const, points: 0 };
  const tierKey = resolved ? resolved.tier : ("miss" as const);

  await prisma.dailyAnswer.create({
    data: {
      playId: play.id,
      promptIndex,
      answerNorm: resolved
        ? normalizeAnswer(resolved.title)
        : answerNorm,
      answerRaw: resolved ? resolved.title : answerRaw,
      points: scored.points,
      tier: resolved ? resolved.tier : "miss",
    },
  });

  const nextCount = (play.answers.length || 0) + 1;
  const finished = nextCount >= DAILY_PROMPT_COUNT;
  const updated = await prisma.dailyPlay.update({
    where: { id: play.id },
    data: {
      totalScore: { increment: scored.points },
      finished,
      displayName,
    },
  });

  return {
    ok: true,
    points: scored.points,
    tier: resolved ? resolved.tier : "miss",
    tierLabel: tierLabel(tierKey),
    matchedTitle: resolved?.title ?? null,
    autocorrected: Boolean(resolved?.autocorrected),
    typed: resolved?.typed ?? null,
    source: resolved?.source,
    totalScore: updated.totalScore,
    finished,
    promptIndex,
  };
}
