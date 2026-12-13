import { rateBook } from "@/lib/actions";

type Props = {
  bookId: string;
  workId: string;
  average: number;
  count: number;
  mine: number | null;
  signedIn: boolean;
};

export function RatingForm({
  bookId,
  workId,
  average,
  count,
  mine,
  signedIn,
}: Props) {
  return (
    <div className="rating-block">
      <div className="rating-summary">
        <span className="rating-score">
          {count ? average.toFixed(1) : "—"}
        </span>
        <span className="rating-meta">
          {count
            ? `${count} rating${count === 1 ? "" : "s"}`
            : "No ratings yet"}
          {mine ? ` · your ${mine}★` : null}
        </span>
      </div>
      {signedIn ? (
        <div className="rating-stars" role="group" aria-label="Rate this book">
          {[1, 2, 3, 4, 5].map((stars) => (
            <form key={stars} action={rateBook}>
              <input type="hidden" name="bookId" value={bookId} />
              <input type="hidden" name="workId" value={workId} />
              <input type="hidden" name="stars" value={stars} />
              <button
                type="submit"
                className={
                  mine && mine >= stars ? "star-btn active" : "star-btn"
                }
                aria-label={`${stars} star${stars === 1 ? "" : "s"}`}
              >
                ★
              </button>
            </form>
          ))}
        </div>
      ) : (
        <p className="muted-note">
          <a href={`/login?callbackUrl=/books/${workId}`}>Sign in</a> to rate.
        </p>
      )}
    </div>
  );
}
