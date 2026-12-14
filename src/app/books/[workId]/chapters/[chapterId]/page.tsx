import Link from "next/link";
import { notFound } from "next/navigation";
import { BookCover } from "@/components/BookCover";
import { CommentForm } from "@/components/CommentForm";
import { CommentThread } from "@/components/CommentThread";
import { GenreTags } from "@/components/GenreTags";
import { setCurrentChapter } from "@/lib/actions";
import { auth } from "@/lib/auth";
import { ensureBook } from "@/lib/books";
import { genresFromBook } from "@/lib/genres";
import { prisma } from "@/lib/prisma";
import { isChapterLocked, readerChapterIndex } from "@/lib/spoilers";

type Props = {
  params: Promise<{ workId: string; chapterId: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { workId, chapterId } = await params;
  const book = await ensureBook(workId);
  const chapter = book?.chapters.find((c) => c.id === chapterId);
  return {
    title: chapter ? `${chapter.title} · ${book?.title}` : "Chapter",
  };
}

export default async function ChapterPage({ params }: Props) {
  const { workId, chapterId } = await params;
  const session = await auth();
  const book = await ensureBook(workId);
  if (!book) notFound();

  const chapter = book.chapters.find((c) => c.id === chapterId);
  if (!chapter) notFound();

  const log = session?.user?.id
    ? await prisma.bookLog.findUnique({
        where: {
          userId_bookId: { userId: session.user.id, bookId: book.id },
        },
      })
    : null;

  const readerIndex = readerChapterIndex(book.chapters, log?.currentChapterId);
  const locked = isChapterLocked(chapter.index, readerIndex, {
    signedIn: Boolean(session?.user),
    finished: log?.status === "FINISHED",
  });

  const comments = locked
    ? []
    : await prisma.comment.findMany({
        where: { chapterId },
        include: { user: { select: { name: true, email: true } } },
        orderBy: { createdAt: "asc" },
      });

  const prev = book.chapters.find((c) => c.index === chapter.index - 1);
  const next = book.chapters.find((c) => c.index === chapter.index + 1);
  const genres = genresFromBook(book);

  return (
    <div className="page-shell chapter-page">
      <p className="breadcrumb">
        <Link href={`/books/${workId}`}>{book.title}</Link> / {chapter.title}
      </p>

      <div className="chapter-hero">
        <BookCover title={book.title} coverUrl={book.coverUrl} size="sm" />
        <div>
          <GenreTags genres={genres.slice(0, 3)} />
          <p className="chapter-kicker">Chapter {chapter.index}</p>
          <h1 className="page-title">{chapter.title}</h1>
          <p className="section-intro">
            Margin notes for <em>{book.title}</em>. Stay spoiler-kind — keep it
            to this chapter.
          </p>
        </div>
      </div>

      <div className="cta-row" style={{ marginBottom: "1.25rem" }}>
        {prev ? (
          <Link
            href={`/books/${workId}/chapters/${prev.id}`}
            className="btn-secondary"
          >
            ← {prev.title}
          </Link>
        ) : null}
        {next ? (
          <Link
            href={`/books/${workId}/chapters/${next.id}`}
            className="btn-secondary"
          >
            {next.title} →
          </Link>
        ) : null}
        {session?.user ? (
          <form action={setCurrentChapter}>
            <input type="hidden" name="bookId" value={book.id} />
            <input type="hidden" name="chapterId" value={chapter.id} />
            <input type="hidden" name="workId" value={workId} />
            <button type="submit" className="btn-primary">
              I’m on this chapter
            </button>
          </form>
        ) : null}
      </div>

      <section className="margin-board">
        <h2 className="panel-heading">Margin notes</h2>
        {!locked ? (
          <CommentForm
            chapterId={chapter.id}
            workId={workId}
            signedIn={Boolean(session?.user)}
          />
        ) : null}
        <CommentThread
          comments={comments}
          chapterId={chapter.id}
          workId={workId}
          currentUserId={session?.user?.id}
          signedIn={Boolean(session?.user)}
          locked={locked}
        />
      </section>
    </div>
  );
}
