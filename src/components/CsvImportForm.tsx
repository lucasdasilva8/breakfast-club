"use client";

import { useState } from "react";
import { importShelfCsv } from "@/lib/actions";

type Props = {
  compact?: boolean;
};

export function CsvImportForm({ compact = false }: Props) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const form = (
    <>
      <form
        className="csv-import-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setPending(true);
          setMessage(null);
          const result = await importShelfCsv(fd);
          setMessage(result.message);
          setPending(false);
        }}
      >
        <label>
          CSV file
          <input name="csv" type="file" accept=".csv,text/csv" required />
        </label>
        <button
          type="submit"
          className={compact ? "btn-secondary btn-compact" : "btn-primary"}
          disabled={pending}
        >
          {pending ? "Importing…" : compact ? "Import" : "Import shelves →"}
        </button>
      </form>
      {message ? <p className="muted-note">{message}</p> : null}
    </>
  );

  if (compact) {
    return (
      <details className="csv-import csv-import--aside">
        <summary>Import CSV</summary>
        <p className="csv-import-hint">
          Goodreads or StoryGraph export — we’ll match up to 200 titles.
        </p>
        {form}
      </details>
    );
  }

  return (
    <section className="csv-import">
      <h2>Import from Goodreads / StoryGraph</h2>
      <p className="section-intro">
        Upload a CSV export to fill Want to read, Currently reading, and
        Finished. We’ll match titles via Open Library (up to 200 rows).
      </p>
      {form}
    </section>
  );
}
