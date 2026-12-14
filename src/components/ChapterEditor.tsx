"use client";

import { useState } from "react";
import { renameChapters, resizeChapters } from "@/lib/actions";

type Props = {
  bookId: string;
  workId: string;
  chapterCount: number;
  titles: string[];
  signedIn: boolean;
};

export function ChapterEditor({
  bookId,
  workId,
  chapterCount,
  titles,
  signedIn,
}: Props) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!signedIn) {
    return (
      <p className="muted-note">
        <a href={`/login?callbackUrl=/books/${workId}`}>Sign in</a> to adjust
        chapter count or titles for your edition.
      </p>
    );
  }

  return (
    <div className="chapter-editor">
      <button
        type="button"
        className="btn-secondary btn-compact"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Close chapter editor" : "Edit chapter list"}
      </button>
      {open ? (
        <div className="chapter-editor-panel">
          <p className="muted-note">
            Match the club list to your print, ebook, or audiobook. Chapters
            with existing notes are never deleted.
          </p>
          <form
            className="chapter-editor-form"
            action={async (fd) => {
              setPending(true);
              setMessage(null);
              await resizeChapters(fd);
              setMessage("Chapter count updated.");
              setPending(false);
            }}
          >
            <input type="hidden" name="bookId" value={bookId} />
            <input type="hidden" name="workId" value={workId} />
            <label>
              Total chapters
              <input
                name="chapterCount"
                type="number"
                min={1}
                max={120}
                defaultValue={chapterCount}
                required
              />
            </label>
            <button type="submit" className="btn-secondary" disabled={pending}>
              Set count
            </button>
          </form>

          <form
            className="chapter-editor-form"
            action={async (fd) => {
              setPending(true);
              setMessage(null);
              await renameChapters(fd);
              setMessage("Chapter titles saved.");
              setPending(false);
            }}
          >
            <input type="hidden" name="bookId" value={bookId} />
            <input type="hidden" name="workId" value={workId} />
            <label>
              Titles (one per line — use Part / Chapter wording if you like)
              <textarea
                name="titles"
                rows={Math.min(12, Math.max(6, titles.length))}
                defaultValue={titles.join("\n")}
                required
              />
            </label>
            <button type="submit" className="btn-primary" disabled={pending}>
              Save titles →
            </button>
          </form>
          {message ? <p className="muted-note">{message}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
