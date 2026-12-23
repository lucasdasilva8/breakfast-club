import Link from "next/link";
import type { listFriendActivity } from "@/lib/activity";

type Entry = Awaited<ReturnType<typeof listFriendActivity>>[number];

function timeAgo(date: Date): string {
  const mins = Math.floor((Date.now() - date.getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "America/New_York",
  });
}

function Sentence({ entry }: { entry: Entry }) {
  const book = entry.book ? (
    <Link href={`/books/${entry.book.openLibraryWorkId}`}>
      {entry.book.title}
    </Link>
  ) : null;

  switch (entry.kind) {
    case "started":
      return <>started {book}</>;
    case "finished":
      return <>finished {book}</>;
    case "dnf":
      return <>did not finish {book}</>;
    case "rated":
      return (
        <>
          rated {book} {"★".repeat(Number(entry.detail) || 0)}
        </>
      );
    case "shelved":
      return (
        <>
          added {book ?? "a book"} to {entry.detail}
        </>
      );
    case "goal":
      return <>set a goal of {entry.detail}</>;
    default:
      return <>updated their shelf</>;
  }
}

export function FriendFeed({ entries }: { entries: Entry[] }) {
  if (!entries.length) {
    return (
      <p className="empty-state">
        Nothing yet. When friends start, finish, rate or shelve books, it shows
        up here.
      </p>
    );
  }
  return (
    <ul className="feed-list">
      {entries.map((entry) => (
        <li key={entry.id}>
          <span>
            <Link href={`/readers/${entry.user.id}`}>
              <strong>{entry.user.name || "Reader"}</strong>
            </Link>{" "}
            <Sentence entry={entry} />
          </span>
          <time dateTime={entry.createdAt.toISOString()}>
            {timeAgo(entry.createdAt)}
          </time>
        </li>
      ))}
    </ul>
  );
}
