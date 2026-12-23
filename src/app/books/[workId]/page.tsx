import Link from "next/link";
import { notFound } from "next/navigation";
import { BookCover } from "@/components/BookCover";
import { BuddyReadPanel } from "@/components/BuddyReadPanel";
import { ChapterEditor } from "@/components/ChapterEditor";
import { GenreTags } from "@/components/GenreTags";
import { LogBookButtons } from "@/components/LogBookButtons";
import { RatingForm } from "@/components/RatingForm";
import { ReadingTracker } from "@/components/ReadingTracker";
import { ShelfPicker } from "@/components/ShelfPicker";
import { SuggestBookForm } from "@/components/SuggestBookForm";
import {
  ensureBook,
  ensurePageCount,
  getBookRatingSummary,
} from "@/lib/books";
import { formatBlurb } from "@/lib/blurbs";
import { genresFromBook } from "@/lib/genres";
import { prisma } from "@/lib/prisma";
import { toDateInput } from "@/lib/reading-dates";
import { getSessionSafe } from "@/lib/session";
import { isChapterLocked, readerChapterIndex } from "@/lib/spoilers";
import { setFavoriteBook } from "@/lib/tracking-actions";
import type { BookLogStatus } from "@/lib/types";

type Props = {
  params: Promise<{ workId: string }>;
  searchParams: Promise<{ buddy?: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { workId } = await params;
  const book = await ensureBook(workId);
  return { title: book?.title || "Book" };
}

export default async function BookPage({ params, searchParams }: Props) {
  const { workId } = await params;
  const { buddy } = await searchParams;
  const session = await getSessionSafe();
  const book = await ensureBook(workId);
  if (!book) notFound();

  const [commentCounts, log, rating, mySuggestion, suggestionCount] =
    await Promise.all([
      prisma.comment.groupBy({
        by: ["chapterId"],
        where: { chapterId: { in: book.chapters.map((c) => c.id) } },
        _count: { _all: true },
      }),
      session?.user?.id
        ? prisma.bookLog.findUnique({
            where: {
              userId_bookId: { userId: session.user.id, bookId: book.id },
            },
          })
        : Promise.resolve(null),
      getBookRatingSummary(book.id, session?.user?.id),
      session?.user?.id
        ? prisma.bookSuggestion.findUnique({
            where: {
              userId_bookId: { userId: session.user.id, bookId: book.id },
            },
          })
        : Promise.resolve(null),
      prisma.bookSuggestion.count({ where: { bookId: book.id } }),
    ]);

  const userId = session?.user?.id;
  const [shelves, me] = userId
    ? await Promise.all([
        prisma.shelf.findMany({
          where: { userId },
          orderBy: { name: "asc" },
          include: { items: { where: { bookId: book.id } } },
        }),
        prisma.user.findUnique({
          where: { id: userId },
          select: { favoriteBookId: true },
        }),
      ])
    : [[], null];
  const needsPages =
    log && (log.status === "READING" || log.status === "DNF") && !log.totalPages;
  const pageCount = needsPages ? await ensurePageCount(book) : book.pageCount;
  const isFavorite = me?.favoriteBookId === book.id;

  const countMap = new Map(
    commentCounts.map((c) => [c.chapterId, c._count._all])
  );
  const genres = genresFromBook(book);
  const blurb = formatBlurb(book.description, 360);
  const readerIndex = readerChapterIndex(book.chapters, log?.currentChapterId);
  const finished = log?.status === "FINISHED";

  return (
    <div className="page-shell">
      <p className="breadcrumb">
        <Link href="/search">Search</Link> / {book.title}
      </p>
      <div className="book-hub">
        <div className="book-hub-cover">
          <BookCover title={book.title} coverUrl={book.coverUrl} size="hero" />
        </div>
        <div className="book-hub-copy">
          <GenreTags genres={genres} />
          <h1>{book.title}</h1>
          <p className="authors">{book.authors}</p>
          {blurb.text ? (
            <p className="book-summary">
              {blurb.languageLabel ? (
                <span className="lang-badge">{blurb.languageLabel}</span>
              ) : null}
              {blurb.text}
            </p>
          ) : (
            <p className="muted-note">
              Discussion only — no book text. Chapters are numbered for shared
              reference; your edition may vary slightly.
            </p>
          )}

          <RatingForm
            bookId={book.id}
            workId={workId}
            average={rating.average}
            count={rating.count}
            mine={rating.mine}
            signedIn={Boolean(session?.user)}
          />

          <LogBookButtons
            bookId={book.id}
            workId={workId}
            currentStatus={(log?.status as BookLogStatus) || null}
            signedIn={Boolean(session?.user)}
          />
          {userId ? (
            isFavorite ? (
              <p className="form-note">★ Your favorite book</p>
            ) : (
              <form action={setFavoriteBook}>
                <input type="hidden" name="bookId" value={book.id} />
                <button type="submit" className="favorite-btn">
                  ☆ Set as favorite
                </button>
              </form>
            )
          ) : null}
          {log ? (
            <ReadingTracker
              bookId={book.id}
              workId={workId}
              status={log.status}
              startedAt={toDateInput(log.startedAt)}
              finishedAt={toDateInput(log.finishedAt)}
              currentPage={log.currentPage}
              totalPages={log.totalPages ?? (pageCount || null)}
              today={toDateInput(new Date())}
            />
          ) : null}
          {userId ? (
            <ShelfPicker
              bookId={book.id}
              workId={workId}
              shelves={shelves.map((s) => ({
                id: s.id,
                name: s.name,
                has: s.items.length > 0,
              }))}
            />
          ) : null}
          {log?.currentChapterId ? (
            <p className="muted-note">
              <Link
                href={`/books/${workId}/chapters/${log.currentChapterId}`}
              >
                Jump to your chapter →
              </Link>
            </p>
          ) : null}

          <div className="suggest-panel">
            <h2 className="panel-heading">Suggest this read</h2>
            <p className="muted-note">
              {suggestionCount
                ? `${suggestionCount} club member${suggestionCount === 1 ? " has" : "s have"} recommended this.`
                : "Be the first to tip the club toward this title."}
            </p>
            <SuggestBookForm
              bookId={book.id}
              workId={workId}
              alreadySuggested={Boolean(mySuggestion)}
              signedIn={Boolean(session?.user)}
            />
          </div>

          <BuddyReadPanel
            bookId={book.id}
            workId={workId}
            signedIn={Boolean(session?.user)}
            initialToken={buddy || null}
          />
        </div>
      </div>

      <section className="chapter-board">
        <div className="section-head">
          <div>
            <h2 className="panel-heading">Chapters</h2>
            <p className="muted-note">
              Pick the chapter you’re on — later chapters stay shielded until
              you catch up.
            </p>
          </div>
        </div>

        <ChapterEditor
          bookId={book.id}
          workId={workId}
          chapterCount={book.chapters.length}
          titles={book.chapters.map((c) => c.title)}
          signedIn={Boolean(session?.user)}
        />

        <ul className="chapter-list">
          {book.chapters.map((chapter) => {
            const n = countMap.get(chapter.id) || 0;
            const locked = isChapterLocked(chapter.index, readerIndex, {
              signedIn: Boolean(session?.user),
              finished,
            });
            return (
              <li key={chapter.id}>
                <Link
                  href={`/books/${workId}/chapters/${chapter.id}`}
                  className={locked ? "chapter-locked" : undefined}
                >
                  <span className="chapter-index">
                    {String(chapter.index).padStart(2, "0")}
                  </span>
                  <span className="chapter-title">{chapter.title}</span>
                  <span className={`chapter-notes${n ? " hot" : ""}`}>
                    {locked
                      ? "Shielded"
                      : n
                        ? `${n} note${n === 1 ? "" : "s"}`
                        : "Open"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
