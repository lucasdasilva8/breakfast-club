"use client";

import { useRef } from "react";
import { createForumComment } from "@/lib/actions";

type Props = {
  postId: string;
  slug: string;
  parentId?: string;
  signedIn: boolean;
  placeholder?: string;
};

export function ForumCommentForm({
  postId,
  slug,
  parentId,
  signedIn,
  placeholder = "Add a reply…",
}: Props) {
  const ref = useRef<HTMLFormElement>(null);

  if (!signedIn) {
    return (
      <p className="muted-note">
        <a href={`/login?callbackUrl=/forums/${slug}/posts/${postId}`}>
          Sign in
        </a>{" "}
        to reply.
      </p>
    );
  }

  return (
    <form
      ref={ref}
      className="comment-form"
      action={async (fd) => {
        await createForumComment(fd);
        ref.current?.reset();
      }}
    >
      <input type="hidden" name="postId" value={postId} />
      <input type="hidden" name="slug" value={slug} />
      {parentId ? <input type="hidden" name="parentId" value={parentId} /> : null}
      <textarea name="body" required rows={3} placeholder={placeholder} />
      <button type="submit" className="btn-primary">
        Reply
      </button>
    </form>
  );
}
