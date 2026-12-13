"use client";

import { useRef } from "react";
import { createForumPost } from "@/lib/actions";

type Props = { forumId: string; slug: string };

export function CreatePostForm({ forumId, slug }: Props) {
  const ref = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={ref}
      className="auth-form forum-form"
      action={async (fd) => {
        await createForumPost(fd);
        ref.current?.reset();
      }}
    >
      <input type="hidden" name="forumId" value={forumId} />
      <input type="hidden" name="slug" value={slug} />
      <label>
        Title
        <input
          name="title"
          required
          maxLength={160}
          placeholder="What’s on your mind?"
        />
      </label>
      <label>
        Post
        <textarea
          name="body"
          required
          rows={5}
          maxLength={8000}
          placeholder="Share a take, ask for recs, spoil carefully…"
        />
      </label>
      <button type="submit" className="btn-primary">
        Post thread →
      </button>
    </form>
  );
}
