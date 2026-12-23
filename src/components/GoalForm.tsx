"use client";

import { useActionState, useState } from "react";
import { setReadingGoal } from "@/lib/tracking-actions";

type Props = {
  years: number[];
  targets: Record<number, number>;
};

export function GoalForm({ years, targets }: Props) {
  const [state, save, pending] = useActionState(setReadingGoal, null);
  const [year, setYear] = useState(years[0]!);

  return (
    <>
      <form action={save} className="tracker-form">
        <label>
          Year
          <select
            name="year"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <label>
          Books
          <input
            key={`${year}-${targets[year] ?? ""}`}
            name="target"
            type="number"
            min={0}
            max={1000}
            required
            defaultValue={targets[year] ?? ""}
          />
        </label>
        <button
          type="submit"
          className="btn-secondary btn-compact"
          disabled={pending}
        >
          Save goal
        </button>
      </form>
      {state ? (
        <p className={state.ok ? "form-note" : "rating-error"} role="status">
          {state.message}
        </p>
      ) : null}
    </>
  );
}
