"use client";

import { useState } from "react";
import { createBuddyInvite } from "@/lib/actions";

type Props = {
  bookId: string;
  workId: string;
  signedIn: boolean;
  initialToken?: string | null;
};

export function BuddyReadPanel({
  bookId,
  workId,
  signedIn,
  initialToken,
}: Props) {
  const [token, setToken] = useState(initialToken || "");
  const [copied, setCopied] = useState(false);

  if (!signedIn) {
    return (
      <div className="buddy-panel">
        <h2 className="panel-heading">Buddy read</h2>
        <p className="muted-note">
          <a href={`/login?callbackUrl=/books/${workId}`}>Sign in</a> to create
          a shareable invite — friends get a ping when you reach a chapter they
          commented on.
        </p>
      </div>
    );
  }

  const shareUrl =
    typeof window !== "undefined" && token
      ? `${window.location.origin}/buddy/${token}`
      : token
        ? `/buddy/${token}`
        : "";

  return (
    <div className="buddy-panel">
      <h2 className="panel-heading">Buddy read</h2>
      <p className="muted-note">
        Read asynchronously together. When a buddy marks a chapter you left
        notes on, you’ll get a quiet notification.
      </p>
      {!token ? (
        <form
          action={async (fd) => {
            await createBuddyInvite(fd);
          }}
        >
          <input type="hidden" name="bookId" value={bookId} />
          <input type="hidden" name="workId" value={workId} />
          <button type="submit" className="btn-secondary">
            Create invite link
          </button>
        </form>
      ) : (
        <div className="buddy-link-row">
          <code className="buddy-link">{shareUrl || `/buddy/${token}`}</code>
          <button
            type="button"
            className="btn-secondary btn-compact"
            onClick={async () => {
              const url =
                shareUrl.startsWith("http")
                  ? shareUrl
                  : `${window.location.origin}/buddy/${token}`;
              await navigator.clipboard.writeText(url);
              setCopied(true);
              setToken(token);
              window.setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      )}
    </div>
  );
}
