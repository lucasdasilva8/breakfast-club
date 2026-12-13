"use client";

import { useRef } from "react";
import { createComment } from "@/lib/actions";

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
  placeholder = "Share a thought on this chapter…",
  signedIn,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);

  if (!signedIn) {
    return (
      <p className="muted-note">
        <a href="/login">Sign in</a> to join the conversation.
      </p>
    );
  }

  return (
    <form
      ref={formRef}
      className="comment-form"
      action={async (fd) => {
        await createComment(fd);
        formRef.current?.reset();
      }}
    >
      <input type="hidden" name="chapterId" value={chapterId} />
      <input type="hidden" name="workId" value={workId} />
      {parentId ? <input type="hidden" name="parentId" value={parentId} /> : null}
      <textarea name="body" required rows={3} placeholder={placeholder} />
      <button type="submit" className="btn-primary">
        Post
      </button>
    </form>
  );
}
