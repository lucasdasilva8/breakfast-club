"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sanitizeUserText } from "@/lib/security";
import type { BookLogStatus } from "@/lib/types";

const ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;

function validId(value: string | null | undefined): value is string {
  return !!value && ID_RE.test(value);
}

export async function createComment(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const body = sanitizeUserText(formData.get("body")?.toString() || "", 4000);
  const chapterId = formData.get("chapterId")?.toString();
  const parentId = formData.get("parentId")?.toString() || null;
  const workId = formData.get("workId")?.toString();

  if (!body || !validId(chapterId)) return;
  if (parentId && !validId(parentId)) return;

  await prisma.comment.create({
    data: {
      body,
      chapterId,
      userId: session.user.id,
      parentId,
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
  if (!["WANT_TO_READ", "READING", "FINISHED"].includes(status)) return;
  if (chapterId && !validId(chapterId)) return;

  const now = new Date();
  await prisma.bookLog.upsert({
    where: {
      userId_bookId: { userId: session.user.id, bookId },
    },
    create: {
      userId: session.user.id,
      bookId,
      status,
      currentChapterId: status === "READING" ? chapterId : null,
      startedAt: status === "READING" || status === "FINISHED" ? now : null,
      finishedAt: status === "FINISHED" ? now : null,
    },
    update: {
      status,
      currentChapterId:
        status === "READING"
          ? chapterId
          : status === "FINISHED"
            ? undefined
            : null,
      startedAt: status === "READING" ? now : undefined,
      finishedAt: status === "FINISHED" ? now : null,
    },
  });

  if (workId) revalidatePath(`/books/${workId}`);
  revalidatePath("/library");
  revalidatePath("/");
}

export async function setCurrentChapter(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const bookId = formData.get("bookId")?.toString();
  const chapterId = formData.get("chapterId")?.toString();
  const workId = formData.get("workId")?.toString();

  if (!validId(bookId) || !validId(chapterId)) return;

  const now = new Date();
  await prisma.bookLog.upsert({
    where: {
      userId_bookId: { userId: session.user.id, bookId },
    },
    create: {
      userId: session.user.id,
      bookId,
      status: "READING",
      currentChapterId: chapterId,
      startedAt: now,
    },
    update: {
      status: "READING",
      currentChapterId: chapterId,
      startedAt: now,
      finishedAt: null,
    },
  });

  if (workId) {
    revalidatePath(`/books/${workId}`);
    revalidatePath(`/books/${workId}/chapters/${chapterId}`);
  }
  revalidatePath("/library");
  revalidatePath("/");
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

export async function rateBook(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const bookId = formData.get("bookId")?.toString();
  const workId = formData.get("workId")?.toString();
  const stars = Number(formData.get("stars"));

  if (!validId(bookId) || !Number.isInteger(stars) || stars < 1 || stars > 5) {
    return;
  }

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

  if (workId) revalidatePath(`/books/${workId}`);
  revalidatePath("/");
  revalidatePath("/suggest");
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
