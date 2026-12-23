import { removeFriend } from "@/lib/actions";

/** Two-step remove so a stray tap doesn’t drop a friend. */
export function RemoveFriend({
  friendId,
  name,
}: {
  friendId: string;
  name: string;
}) {
  return (
    <details className="confirm-action">
      <summary>Remove friend</summary>
      <form action={removeFriend}>
        <input type="hidden" name="friendId" value={friendId} />
        <button type="submit" className="btn-secondary btn-compact">
          Yes, remove {name}
        </button>
      </form>
    </details>
  );
}
