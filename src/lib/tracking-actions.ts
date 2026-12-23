"use server";

import { revalidatePath } from "next/cache";
import { recordActivity } from "@/lib/activity";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { currentReadingYear, parseDateInput } from "@/lib/reading-dates";
import { sanitizePublicLabel } from "@/lib/security";

export type FormState = { ok: boolean; message: string } | null;

const ID_RE = /^[a-zA-Z0-9_-]{6,128}$/;
const MAX_SHELVES = 30;
const MAX_PAGES = 20000;

function field(formData: FormData, name: string): string {
  return formData.get(name)?.toString().trim() || "";
}

async function currentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id || null;
}

function refreshBook(workId: string, userId: string) {
  if (workId) revalidatePath(`/books/${workId}`);
  revalidatePath("/library");
  revalidatePath("/me");
  revalidatePath(`/readers/${userId}`);
  revalidatePath(`/readers/${userId}/stats`);
}

const fail = (message: string): FormState => ({ ok: false, message });

export async function updateReadingDates(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const userId = await currentUserId();
  if (!userId) return fail("Sign in first.");
  const bookId = field(formData, "bookId");
  if (!ID_RE.test(bookId)) return fail("Couldn’t save those dates.");

  const log = await prisma.bookLog.findUnique({
    where: { userId_bookId: { userId, bookId } },
  });
  if (!log) return fail("Add this book to your library first.");

  // Only touch the fields the form actually showed
  const startedAt = formData.has("startedAt")
    ? parseDateInput(field(formData, "startedAt"))
    : log.startedAt;
  const finishedAt = formData.has("finishedAt")
    ? parseDateInput(field(formData, "finishedAt"))
    : log.finishedAt;
  if (startedAt === undefined || finishedAt === undefined) {
    return fail("Use a real date, today or earlier.");
  }
  if (
    formData.has("finishedAt") &&
    startedAt &&
    finishedAt &&
    finishedAt.toISOString().slice(0, 10) < startedAt.toISOString().slice(0, 10)
  ) {
    return fail("Finish date can’t be before the start date.");
  }

  await prisma.bookLog.update({
    where: { id: log.id },
    data: { startedAt, finishedAt },
  });
  refreshBook(field(formData, "workId"), userId);
  return { ok: true, message: "Dates saved." };
}

export async function updateReadingProgress(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const userId = await currentUserId();
  if (!userId) return fail("Sign in first.");
  const bookId = field(formData, "bookId");
  if (!ID_RE.test(bookId)) return fail("Couldn’t save your page.");

  const currentRaw = field(formData, "currentPage");
  const totalRaw = field(formData, "totalPages");
  const currentPage = currentRaw ? Number(currentRaw) : null;
  const totalPages = totalRaw ? Number(totalRaw) : null;
  const valid = (n: number | null, min: number) =>
    n === null || (Number.isInteger(n) && n >= min && n <= MAX_PAGES);
  if (!valid(currentPage, 0) || !valid(totalPages, 1)) {
    return fail("Enter whole page numbers.");
  }
  if (currentPage !== null && totalPages !== null && currentPage > totalPages) {
    return fail("That’s past the last page.");
  }

  const { count } = await prisma.bookLog.updateMany({
    where: { userId, bookId },
    data: { currentPage, totalPages },
  });
  if (!count) return fail("Add this book to your library first.");
  refreshBook(field(formData, "workId"), userId);
  return { ok: true, message: "Progress saved." };
}

async function addToShelf(
  userId: string,
  shelf: { id: string; name: string },
  bookId: string
) {
  const key = { shelfId_bookId: { shelfId: shelf.id, bookId } };
  if (await prisma.shelfItem.findUnique({ where: key })) return;
  await prisma.shelfItem.upsert({
    where: key,
    create: { shelfId: shelf.id, bookId },
    update: {},
  });
  await recordActivity({ userId, kind: "shelved", bookId, detail: shelf.name });
}

export async function createShelf(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const userId = await currentUserId();
  if (!userId) return fail("Sign in first.");
  const name = sanitizePublicLabel(
    field(formData, "name").replace(/\s+/g, " "),
    40
  );
  if (!name) return fail("Pick a short, friendly shelf name.");
  const bookId = field(formData, "bookId");

  let shelf = await prisma.shelf.findFirst({
    where: { userId, name: { equals: name, mode: "insensitive" } },
  });
  if (!shelf) {
    if ((await prisma.shelf.count({ where: { userId } })) >= MAX_SHELVES) {
      return fail(`You can have up to ${MAX_SHELVES} shelves.`);
    }
    shelf = await prisma.shelf.create({ data: { userId, name } });
  }
  if (ID_RE.test(bookId)) await addToShelf(userId, shelf, bookId);

  refreshBook(field(formData, "workId"), userId);
  return { ok: true, message: `Saved to “${shelf.name}”.` };
}

export async function toggleShelfBook(formData: FormData): Promise<void> {
  const userId = await currentUserId();
  if (!userId) return;
  const shelfId = field(formData, "shelfId");
  const bookId = field(formData, "bookId");
  if (!ID_RE.test(shelfId) || !ID_RE.test(bookId)) return;

  const shelf = await prisma.shelf.findFirst({
    where: { id: shelfId, userId },
  });
  if (!shelf) return;

  if (field(formData, "on") === "1") {
    await addToShelf(userId, shelf, bookId);
  } else {
    await prisma.shelfItem.deleteMany({ where: { shelfId, bookId } });
  }
  refreshBook(field(formData, "workId"), userId);
}

export async function deleteShelf(formData: FormData): Promise<void> {
  const userId = await currentUserId();
  if (!userId) return;
  const shelfId = field(formData, "shelfId");
  if (!ID_RE.test(shelfId)) return;
  await prisma.shelf.deleteMany({ where: { id: shelfId, userId } });
  refreshBook("", userId);
}

export async function setFavoriteBook(formData: FormData): Promise<void> {
  const userId = await currentUserId();
  if (!userId) return;
  const bookId = field(formData, "bookId");
  if (!ID_RE.test(bookId)) return;
  const book = await prisma.book.findUnique({
    where: { id: bookId },
    select: { id: true, openLibraryWorkId: true },
  });
  if (!book) return;
  await prisma.user.update({
    where: { id: userId },
    data: { favoriteBookId: book.id },
  });
  refreshBook(book.openLibraryWorkId, userId);
  revalidatePath("/friends");
}

export async function setReadingGoal(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const userId = await currentUserId();
  if (!userId) return fail("Sign in first.");
  const year = Number(field(formData, "year"));
  const target = Number(field(formData, "target"));
  const thisYear = currentReadingYear();
  if (year !== thisYear && year !== thisYear + 1) {
    return fail("Choose this year or next year.");
  }
  if (!Number.isInteger(target) || target < 0 || target > 1000) {
    return fail("Enter a number from 0 to 1000.");
  }

  const key = { userId_year: { userId, year } };
  if (target === 0) {
    await prisma.readingGoal.deleteMany({ where: { userId, year } });
  } else {
    const prev = await prisma.readingGoal.findUnique({ where: key });
    await prisma.readingGoal.upsert({
      where: key,
      create: { userId, year, target },
      update: { target },
    });
    if (prev?.target !== target) {
      await recordActivity({
        userId,
        kind: "goal",
        detail: `${target} book${target === 1 ? "" : "s"} in ${year}`,
      });
    }
  }
  refreshBook("", userId);
  return {
    ok: true,
    message: target ? `Goal set for ${year}.` : `Goal for ${year} removed.`,
  };
}
