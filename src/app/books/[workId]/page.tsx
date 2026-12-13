import Link from "next/link";
import { notFound } from "next/navigation";
import { BookCover } from "@/components/BookCover";
import { LogBookButtons } from "@/components/LogBookButtons";
import { auth } from "@/lib/auth";
import { ensureBook } from "@/lib/books";
import { prisma } from "@/lib/prisma";
import type { BookLogStatus } from "@/lib/types";

type Props = {
  params: Promise<{ workId: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { workId } = await params;
  const book = await ensureBook(workId);
  return { title: book?.title || "Book" };
}

export default async function BookPage({ params }: Props) {
  const { workId } = await params;
  const session = await auth();
  const book = await ensureBook(workId);
  if (!book) notFound();

  const [commentCounts, log] = await Promise.all([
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
  ]);

  const countMap = new Map(
    commentCounts.map((c) => [c.chapterId, c._count._all])
  );

  return (
    <div className="page-shell">
      <p className="breadcrumb">
        <Link href="/search">Search</Link> / {book.title}
      </p>
      <div className="book-hub">
        <BookCover title={book.title} coverUrl={book.coverUrl} size="lg" />
        <div>
          <h1>{book.title}</h1>
          <p className="authors">{book.authors}</p>
          <p className="muted-note">
            Discussion only — no book text. Chapters are numbered for shared
            reference; your edition may vary slightly.
          </p>
          <LogBookButtons
            bookId={book.id}
            workId={workId}
            currentStatus={(log?.status as BookLogStatus) || null}
            signedIn={Boolean(session?.user)}
          />
          {log?.currentChapterId ? (
            <p className="muted-note">
              <Link
                href={`/books/${workId}/chapters/${log.currentChapterId}`}
              >
                Jump to your chapter →
              </Link>
            </p>
          ) : null}
          <h2
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "1.35rem",
              marginTop: "1.75rem",
            }}
          >
            Chapters
          </h2>
          <ul className="chapter-list">
            {book.chapters.map((chapter) => {
              const n = countMap.get(chapter.id) || 0;
              return (
                <li key={chapter.id}>
                  <Link href={`/books/${workId}/chapters/${chapter.id}`}>
                    <span>{chapter.title}</span>
                    <span className="muted-note">
                      {n} note{n === 1 ? "" : "s"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
