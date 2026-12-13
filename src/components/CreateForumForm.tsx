"use client";

import { useRef } from "react";
import { createForum } from "@/lib/actions";

const GENRES = [
  "General",
  "Literary",
  "Mystery",
  "Speculative",
  "Romance",
  "Nonfiction",
  "YA",
  "Classics",
  "Poetry",
  "Other",
];

export function CreateForumForm() {
  const ref = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={ref}
      className="auth-form forum-form"
      action={async (fd) => {
        await createForum(fd);
        ref.current?.reset();
      }}
    >
      <label>
        Forum name
        <input
          name="name"
          required
          maxLength={80}
          placeholder="e.g. Cozy Mysteries"
        />
      </label>
      <label>
        Genre / type
        <select name="genre" defaultValue="General" className="forum-select">
          {GENRES.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </label>
      <label>
        Description
        <textarea
          name="description"
          required
          rows={3}
          maxLength={400}
          placeholder="What’s this board for?"
        />
      </label>
      <button type="submit" className="btn-primary">
        Create forum →
      </button>
    </form>
  );
}
