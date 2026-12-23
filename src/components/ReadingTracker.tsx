"use client";

import { useActionState } from "react";
import {
  updateReadingDates,
  updateReadingProgress,
  type FormState,
} from "@/lib/tracking-actions";

type Props = {
  bookId: string;
  workId: string;
  status: string;
  startedAt: string;
  finishedAt: string;
  currentPage: number | null;
  totalPages: number | null;
  today: string;
};

function Note({ state }: { state: FormState }) {
  if (!state) return null;
  return (
    <p className={state.ok ? "form-note" : "rating-error"} role="status">
      {state.message}
    </p>
  );
}

/** Page progress and start/finish dates for a book on the reader’s shelf. */
export function ReadingTracker(props: Props) {
  const { bookId, workId, status, today } = props;
  const [dateState, saveDates, savingDates] = useActionState(
    updateReadingDates,
    null
  );
  const [pageState, savePages, savingPages] = useActionState(
    updateReadingProgress,
    null
  );

  if (status === "WANT_TO_READ") return null;

  const { currentPage, totalPages } = props;
  const percent =
    totalPages && currentPage != null
      ? Math.min(100, Math.round((currentPage / totalPages) * 100))
      : null;

  return (
    <div className="tracker-panel">
      {status !== "FINISHED" ? (
        <form
          key={`pages-${currentPage}-${totalPages}`}
          action={savePages}
          className="tracker-form"
        >
          <input type="hidden" name="bookId" value={bookId} />
          <input type="hidden" name="workId" value={workId} />
          <label>
            Page
            <input
              name="currentPage"
              type="number"
              min={0}
              max={20000}
              defaultValue={currentPage ?? ""}
            />
          </label>
          <label>
            of
            <input
              name="totalPages"
              type="number"
              min={1}
              max={20000}
              defaultValue={totalPages ?? ""}
            />
          </label>
          <button
            type="submit"
            className="btn-secondary btn-compact"
            disabled={savingPages}
          >
            Update
          </button>
        </form>
      ) : null}
      {status !== "FINISHED" && percent != null ? (
        <div
          className="progress-row"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Reading progress"
        >
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${percent}%` }} />
          </div>
          <span>{percent}%</span>
        </div>
      ) : null}
      {status !== "FINISHED" ? <Note state={pageState} /> : null}

      <form
        key={`dates-${props.startedAt}-${props.finishedAt}`}
        action={saveDates}
        className="tracker-form"
      >
        <input type="hidden" name="bookId" value={bookId} />
        <input type="hidden" name="workId" value={workId} />
        <label>
          Started
          <input
            name="startedAt"
            type="date"
            max={today}
            defaultValue={props.startedAt}
          />
        </label>
        {status === "FINISHED" ? (
          <label>
            Finished
            <input
              name="finishedAt"
              type="date"
              max={today}
              defaultValue={props.finishedAt}
            />
          </label>
        ) : null}
        <button
          type="submit"
          className="btn-secondary btn-compact"
          disabled={savingDates}
        >
          Save dates
        </button>
      </form>
      <Note state={dateState} />
    </div>
  );
}
