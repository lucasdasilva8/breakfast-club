"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createShelf, toggleShelfBook } from "@/lib/tracking-actions";

type Props = {
  bookId: string;
  workId: string;
  shelves: { id: string; name: string; has: boolean }[];
};

/** Put a book on any number of the reader’s own shelves. */
export function ShelfPicker({ bookId, workId, shelves }: Props) {
  const [state, create, pending] = useActionState(createShelf, null);

  return (
    <div className="shelf-picker">
      <h2 className="panel-heading">Your shelves</h2>
      {shelves.length ? (
        <div className="shelf-chips">
          {shelves.map((shelf) => (
            <form key={shelf.id} action={toggleShelfBook}>
              <input type="hidden" name="shelfId" value={shelf.id} />
              <input type="hidden" name="bookId" value={bookId} />
              <input type="hidden" name="workId" value={workId} />
              <input type="hidden" name="on" value={shelf.has ? "0" : "1"} />
              <button
                type="submit"
                className={`shelf-chip${shelf.has ? " on" : ""}`}
                aria-pressed={shelf.has}
              >
                {shelf.has ? "✓ " : "+ "}
                {shelf.name}
              </button>
            </form>
          ))}
        </div>
      ) : (
        <p className="muted-note">
          Make shelves like “Beach reads” or “Lent out”.
        </p>
      )}
      <form action={create} className="tracker-form">
        <input type="hidden" name="bookId" value={bookId} />
        <input type="hidden" name="workId" value={workId} />
        <label>
          New shelf
          <input name="name" type="text" maxLength={40} required />
        </label>
        <button
          type="submit"
          className="btn-secondary btn-compact"
          disabled={pending}
        >
          Create and add
        </button>
      </form>
      {state ? (
        <p className={state.ok ? "form-note" : "rating-error"} role="status">
          {state.message}
        </p>
      ) : null}
      {shelves.length ? (
        <p className="muted-note">
          <Link href="/library">Browse your shelves →</Link>
        </p>
      ) : null}
    </div>
  );
}
