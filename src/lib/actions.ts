"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { BookLogStatus } from "@/lib/types";

export async function createComment(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const body = formData.get("body")?.toString().trim();
  const chapterId = formData.get("chapterId")?.toString();
  const parentId = formData.get("parentId")?.toString() || null;
  const workId = formData.get("workId")?.toString();

  if (!body || !chapterId || body.length > 4000) return;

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
  if (!commentId) return;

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

  if (!bookId || !status) return;
  if (!["WANT_TO_READ", "READING", "FINISHED"].includes(status)) return;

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

  if (!bookId || !chapterId) return;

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
