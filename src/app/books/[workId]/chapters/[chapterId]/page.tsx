import Link from "next/link";
import { notFound } from "next/navigation";
import { CommentForm } from "@/components/CommentForm";
import { CommentThread } from "@/components/CommentThread";
import { setCurrentChapter } from "@/lib/actions";
import { auth } from "@/lib/auth";
import { ensureBook } from "@/lib/books";
import { prisma } from "@/lib/prisma";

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

  const comments = await prisma.comment.findMany({
    where: { chapterId },
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  });

  const prev = book.chapters.find((c) => c.index === chapter.index - 1);
  const next = book.chapters.find((c) => c.index === chapter.index + 1);

  return (
    <div className="page-shell">
      <p className="breadcrumb">
        <Link href={`/books/${workId}`}>{book.title}</Link> / {chapter.title}
      </p>
      <h1 className="page-title">{chapter.title}</h1>
      <p className="section-intro">
        Margin notes for this chapter of <em>{book.title}</em>. Spoilers for
        later chapters are unkind — keep it here.
      </p>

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
            <button type="submit" className="btn-secondary">
              I’m on this chapter
            </button>
          </form>
        ) : null}
      </div>

      <CommentForm
        chapterId={chapter.id}
        workId={workId}
        signedIn={Boolean(session?.user)}
      />
      <CommentThread
        comments={comments}
        chapterId={chapter.id}
        workId={workId}
        currentUserId={session?.user?.id}
        signedIn={Boolean(session?.user)}
      />
    </div>
  );
}
