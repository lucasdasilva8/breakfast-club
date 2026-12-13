import { suggestBook } from "@/lib/actions";

type Props = {
  bookId: string;
  workId: string;
  alreadySuggested: boolean;
  signedIn: boolean;
};

export function SuggestBookForm({
  bookId,
  workId,
  alreadySuggested,
  signedIn,
}: Props) {
  if (!signedIn) {
    return (
      <p className="muted-note">
        <a href={`/login?callbackUrl=/books/${workId}`}>Sign in</a> to suggest
        this to the club.
      </p>
    );
  }

  return (
    <form action={suggestBook} className="suggest-form">
      <input type="hidden" name="bookId" value={bookId} />
      <input type="hidden" name="workId" value={workId} />
      <label>
        Why should people read it?{" "}
        <span className="muted-note">(optional)</span>
        <textarea
          name="note"
          rows={2}
          maxLength={280}
          placeholder="A one-line pitch for fellow readers…"
        />
      </label>
      <button type="submit" className="btn-secondary">
        {alreadySuggested ? "Update my suggestion →" : "Suggest to the club →"}
      </button>
    </form>
  );
}
