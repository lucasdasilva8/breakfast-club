"use client";

import { useState } from "react";

/** Share link so someone can find you and send a friend request. */
export function CopyProfileLink({ userId }: { userId: string }) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState<string | null>(null);

  async function copy() {
    const url = `${window.location.origin}/readers/${userId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setManual(url);
    }
  }

  return (
    <>
      <button type="button" className="btn-secondary" onClick={copy}>
        {copied ? "Link copied ✓" : "Copy my profile link"}
      </button>
      {manual ? (
        <input
          className="share-link"
          readOnly
          value={manual}
          aria-label="Your profile link"
          onFocus={(e) => e.target.select()}
        />
      ) : null}
    </>
  );
}
