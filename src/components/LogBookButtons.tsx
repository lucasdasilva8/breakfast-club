import { upsertBookLog } from "@/lib/actions";
import { BOOK_LOG_STATUSES, type BookLogStatus } from "@/lib/types";

type Props = {
  bookId: string;
  workId: string;
  currentStatus?: BookLogStatus | null;
  signedIn: boolean;
};

export function LogBookButtons({
  bookId,
  workId,
  currentStatus,
  signedIn,
}: Props) {
  if (!signedIn) {
    return (
      <p className="muted-note">
        <a href="/login">Sign in</a> to add this book to your library.
      </p>
    );
  }

  return (
    <div className="log-buttons" role="group" aria-label="Reading log">
      {BOOK_LOG_STATUSES.map(({ value, label }) => (
        <form key={value} action={upsertBookLog}>
          <input type="hidden" name="bookId" value={bookId} />
          <input type="hidden" name="workId" value={workId} />
          <input type="hidden" name="status" value={value} />
          <button
            type="submit"
            className={
              currentStatus === value ? "btn-secondary active" : "btn-secondary"
            }
          >
            {label}
          </button>
        </form>
      ))}
    </div>
  );
}
