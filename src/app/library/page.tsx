import Link from "next/link";
import { redirect } from "next/navigation";
import { BookRow } from "@/components/BookRow";
import { CsvImportForm } from "@/components/CsvImportForm";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { BOOK_LOG_STATUSES } from "@/lib/types";

export const metadata = { title: "My Library" };
export const dynamic = "force-dynamic";

export default async function LibraryPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/library");
  }

  const logs = await prisma.bookLog.findMany({
    where: { userId: session.user.id },
    include: {
      book: true,
      currentChapter: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div className="page-shell">
      <h1 className="page-title">My library</h1>
      <p className="section-intro">
        Log what you’re reading, wanting, or finished — then jump back into the
        chapter conversation.
      </p>

      <CsvImportForm />

      {!logs.length ? (
        <p className="empty-state">
          Your shelves are empty. <Link href="/search">Find a book</Link>, or
          import a Goodreads / StoryGraph CSV above.
        </p>
      ) : (
        BOOK_LOG_STATUSES.map(({ value, label }) => {
          const shelf = logs.filter((l) => l.status === value);
          if (!shelf.length) return null;
          return (
            <section key={value} className="shelf-block">
              <h2>{label}</h2>
              <div className="book-grid">
                {shelf.map((log) => (
                  <BookRow
                    key={log.id}
                    workId={log.book.openLibraryWorkId}
                    title={log.book.title}
                    authors={log.book.authors}
                    coverUrl={log.book.coverUrl}
                    subjects={log.book.subjects}
                    meta={
                      log.currentChapter
                        ? `On ${log.currentChapter.title}`
                        : undefined
                    }
                  />
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
