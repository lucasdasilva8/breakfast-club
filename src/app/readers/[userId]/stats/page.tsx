import Link from "next/link";
import { notFound } from "next/navigation";
import { BookRow } from "@/components/BookRow";
import { auth } from "@/lib/auth";
import { getFriendship } from "@/lib/friends";
import { genresFromBook } from "@/lib/genres";
import { prisma } from "@/lib/prisma";
import { canSeeReading } from "@/lib/privacy";
import { finishedInYear, loadReadingData, pagesOf } from "@/lib/reader-stats";
import {
  currentReadingYear,
  readingMonth,
  readingYear,
} from "@/lib/reading-dates";

export const dynamic = "force-dynamic";
export const metadata = { title: "Year in books" };

type Props = {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ year?: string }>;
};

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function Bars({ rows }: { rows: { label: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul className="bar-list">
      {rows.map((row) => (
        <li key={row.label}>
          <span>{row.label}</span>
          <div className="progress-track" role="presentation">
            <div
              className="progress-fill"
              style={{ width: `${(row.count / max) * 100}%` }}
            />
          </div>
          <span>{row.count}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function YearInBooksPage({
  params,
  searchParams,
}: Props) {
  const { userId } = await params;
  const { year: yearParam } = await searchParams;
  const session = await auth();

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, profileVisibility: true },
  });
  if (!user) notFound();

  const { status } = await getFriendship(session?.user?.id, userId);
  const display = user.name || "Reader";

  if (!canSeeReading(user.profileVisibility, status)) {
    return (
      <div className="page-shell">
        <section className="reader-panel">
          <h2>Friends only</h2>
          <p className="muted-note">
            {display} shares reading stats with friends.
          </p>
          <Link href={`/readers/${userId}`}>Back to profile →</Link>
        </section>
      </div>
    );
  }

  const data = await loadReadingData(userId);
  const thisYear = currentReadingYear();
  const years = [
    ...new Set([
      thisYear,
      ...data.logs
        .filter((l) => l.status === "FINISHED" && l.finishedAt)
        .map((l) => readingYear(l.finishedAt!)),
    ]),
  ].sort((a, b) => b - a);
  const year = years.includes(Number(yearParam)) ? Number(yearParam) : thisYear;

  const books = finishedInYear(data, year);
  const pages = books.reduce((sum, l) => sum + pagesOf(l), 0);
  const goal = await prisma.readingGoal.findUnique({
    where: { userId_year: { userId, year } },
  });
  const stars = new Map(data.ratings.map((r) => [r.bookId, r.stars]));

  const months = MONTHS.map((label, i) => ({
    label,
    count: books.filter((l) => readingMonth(l.finishedAt!) === i).length,
  }));
  const genreCounts = new Map<string, number>();
  for (const log of books) {
    for (const g of genresFromBook(log.book)) {
      genreCounts.set(g, (genreCounts.get(g) || 0) + 1);
    }
  }
  const genres = [...genreCounts]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
  const spread = [5, 4, 3, 2, 1].map((n) => ({
    label: "★".repeat(n),
    count: books.filter((l) => stars.get(l.bookId) === n).length,
  }));
  const undated = data.logs.filter(
    (l) => l.status === "FINISHED" && !l.finishedAt
  ).length;

  return (
    <div className="page-shell">
      <p className="breadcrumb">
        <Link href={`/readers/${userId}`}>{display}</Link> / Year in books
      </p>
      <h1 className="page-title">
        {display}’s {year} in books
      </h1>

      <nav className="shelf-chips year-picker" aria-label="Year">
        {years.map((y) => (
          <Link
            key={y}
            href={`/readers/${userId}/stats?year=${y}`}
            className={`shelf-chip${y === year ? " on" : ""}`}
          >
            {y}
          </Link>
        ))}
      </nav>

      <div className="stat-row">
        <div className="me-stat">
          <span className="me-stat-value">{books.length}</span>
          <span className="me-stat-label">Books</span>
        </div>
        <div className="me-stat">
          <span className="me-stat-value">{pages.toLocaleString("en-US")}</span>
          <span className="me-stat-label">Pages</span>
        </div>
        {goal ? (
          <div className="me-stat">
            <span className="me-stat-value">
              {Math.min(100, Math.round((books.length / goal.target) * 100))}%
            </span>
            <span className="me-stat-label">of {goal.target} goal</span>
          </div>
        ) : null}
      </div>

      {status === "self" && undated ? (
        <p className="muted-note">
          {undated} finished book{undated === 1 ? " has" : "s have"} no finish
          date. Add dates on the book page to count {undated === 1 ? "it" : "them"}.
        </p>
      ) : null}

      {books.length ? (
        <>
          <div className="reader-grid">
            <section className="reader-panel">
              <h2>By month</h2>
              <Bars rows={months} />
            </section>
            <section className="reader-panel">
              <h2>Genres</h2>
              {genres.length ? (
                <Bars rows={genres} />
              ) : (
                <p className="muted-note">No genre info for these books.</p>
              )}
              <h2>Ratings</h2>
              <Bars rows={spread} />
            </section>
          </div>
          <section className="section">
            <h2>Finished in {year}</h2>
            <div className="book-grid">
              {books.map((log) => (
                <BookRow
                  key={log.id}
                  workId={log.book.openLibraryWorkId}
                  title={log.book.title}
                  authors={log.book.authors}
                  coverUrl={log.book.coverUrl}
                  subjects={log.book.subjects}
                />
              ))}
            </div>
          </section>
        </>
      ) : (
        <p className="empty-state">No books finished in {year} yet.</p>
      )}
    </div>
  );
}
