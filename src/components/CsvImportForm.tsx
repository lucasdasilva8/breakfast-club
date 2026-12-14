"use client";

import { useState } from "react";
import { importShelfCsv } from "@/lib/actions";

export function CsvImportForm() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <section className="csv-import">
      <h2>Import from Goodreads / StoryGraph</h2>
      <p className="section-intro">
        Upload a CSV export to fill Want to read, Currently reading, and
        Finished. We’ll match titles via Open Library (up to 200 rows).
      </p>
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
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? "Importing… (this can take a minute)" : "Import shelves →"}
        </button>
      </form>
      {message ? <p className="muted-note">{message}</p> : null}
    </section>
  );
}