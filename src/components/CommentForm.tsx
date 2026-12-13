"use client";

import { useRef, useState } from "react";
import { createComment } from "@/lib/actions";

const PROMPTS = [
  "Favorite line",
  "Wait, what?",
  "Theory",
  "Felt this",
  "Spoiler-safe take",
];

type Props = {
  chapterId: string;
  workId: string;
  parentId?: string;
  placeholder?: string;
  signedIn: boolean;
};

export function CommentForm({
  chapterId,
  workId,
  parentId,
  placeholder = "Leave a margin note for this chapter…",
  signedIn,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);

  if (!signedIn) {
    return (
      <div className="comment-composer locked">
        <p className="muted-note">
          <a href="/login">Sign in</a> to join the conversation — one tap to
          leave a note in the margins.
        </p>
      </div>
    );
  }

  function applyPrompt(prompt: string) {
    setBody((prev) => {
      if (!prev.trim()) return `${prompt}: `;
      if (prev.includes(prompt)) return prev;
      return `${prev.trim()}\n\n${prompt}: `;
    });
  }

  return (
    <form
      ref={formRef}
      className="comment-composer"
      action={async (fd) => {
        setPending(true);
        await createComment(fd);
        formRef.current?.reset();
        setBody("");
        setPending(false);
      }}
    >
      <input type="hidden" name="chapterId" value={chapterId} />
      <input type="hidden" name="workId" value={workId} />
      {parentId ? <input type="hidden" name="parentId" value={parentId} /> : null}

      {!parentId ? (
        <div className="comment-prompts" role="group" aria-label="Quick starts">
          {PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="prompt-chip"
              onClick={() => applyPrompt(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>
      ) : null}

      <label className="comment-label">
        <span className="sr-only">Your note</span>
        <textarea
          name="body"
          required
          rows={parentId ? 3 : 4}
          maxLength={4000}
          placeholder={placeholder}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </label>

      <div className="comment-composer-bar">
        <span className="comment-count" aria-live="polite">
          {body.length}/4000
        </span>
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? "Posting…" : parentId ? "Reply →" : "Post note →"}
        </button>
      </div>
    </form>
  );
}
