import Link from "next/link";
import type { MarginPreview } from "@/lib/books";

type Props = {
  preview: MarginPreview;
};

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export function MarginNotePreview({ preview }: Props) {
  const href = `/books/${preview.workId}/chapters/${preview.chapterId}`;

  return (
    <aside className="margin-preview">
      <div className="margin-preview-head">
        <div>
          <p className="margin-preview-kicker">In the margins right now</p>
          <h3 className="margin-preview-title">
            {preview.chapterTitle}
            <span className="margin-preview-count">
              {" "}
              · {preview.noteCount} note{preview.noteCount === 1 ? "" : "s"}
            </span>
          </h3>
          <p className="muted-note">
            From <em>{preview.bookTitle}</em>
          </p>
        </div>
        <Link href={href} className="btn-secondary btn-compact">
          Open thread →
        </Link>
      </div>

      {preview.hasExamples ? (
        <p className="example-disclaimer" role="note">
          Includes <strong>example notes</strong> so new visitors can see how
          chapter talk looks.
        </p>
      ) : null}

      <ul className="margin-preview-list">
        {preview.notes.map((note) => (
          <li key={note.id} className="margin-preview-note">
            <span className="comment-avatar" aria-hidden>
              {initials(note.author)}
            </span>
            <div>
              <p className="comment-meta">
                <strong>{note.author}</strong>
                {note.isExample ? (
                  <span className="example-pill">Example</span>
                ) : null}
              </p>
              <p className="comment-body">{note.body}</p>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
