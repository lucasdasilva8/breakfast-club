import Link from "next/link";
import { deleteComment } from "@/lib/actions";
import { CommentForm } from "@/components/CommentForm";
import { hasExampleNotes, isExampleNoteEmail } from "@/lib/examples";

type CommentNode = {
  id: string;
  body: string;
  createdAt: Date;
  userId: string;
  parentId: string | null;
  location?: string | null;
  quote?: string | null;
  user: { name: string | null; email: string | null };
  replies?: CommentNode[];
};

type Props = {
  comments: CommentNode[];
  chapterId: string;
  workId: string;
  currentUserId?: string | null;
  signedIn: boolean;
  locked?: boolean;
};

function formatDate(d: Date) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() || "").join("") || "?";
}

function locationLabel(location?: string | null) {
  if (location === "BEGINNING") return "Beginning";
  if (location === "MIDDLE") return "Middle";
  if (location === "END") return "End";
  return null;
}

function CommentItem({
  comment,
  chapterId,
  workId,
  currentUserId,
  signedIn,
  depth = 0,
}: {
  comment: CommentNode;
  chapterId: string;
  workId: string;
  currentUserId?: string | null;
  signedIn: boolean;
  depth?: number;
}) {
  const displayName = comment.user.name || comment.user.email || "Reader";
  const where = locationLabel(comment.location);
  const isExample = isExampleNoteEmail(comment.user.email);

  return (
    <article
      className={`comment-item depth-${Math.min(depth, 3)}${isExample ? " example-note" : ""}`}
    >
      <div className="comment-avatar" aria-hidden>
        {initials(displayName)}
      </div>
      <div className="comment-main">
        <header className="comment-meta">
          {isExample ? (
            <strong>{displayName}</strong>
          ) : (
            <Link href={`/readers/${comment.userId}`} className="comment-author">
              <strong>{displayName}</strong>
            </Link>
          )}
          {isExample ? <span className="example-pill">Example</span> : null}
          {where ? <span className="anchor-pill">{where}</span> : null}
          <time dateTime={comment.createdAt.toISOString()}>
            {formatDate(comment.createdAt)}
          </time>
        </header>
        {comment.quote ? (
          <blockquote className="comment-quote">“{comment.quote}”</blockquote>
        ) : null}
        <p className="comment-body">{comment.body}</p>
        <div className="comment-actions">
          {signedIn ? (
            <details className="reply-details">
              <summary>Reply</summary>
              <CommentForm
                chapterId={chapterId}
                workId={workId}
                parentId={comment.id}
                placeholder={`Reply to ${displayName}…`}
                signedIn={signedIn}
              />
            </details>
          ) : null}
          {currentUserId === comment.userId ? (
            <form action={deleteComment}>
              <input type="hidden" name="commentId" value={comment.id} />
              <input type="hidden" name="workId" value={workId} />
              <input type="hidden" name="chapterId" value={chapterId} />
              <button type="submit" className="text-button danger">
                Delete
              </button>
            </form>
          ) : null}
        </div>
        {comment.replies?.length ? (
          <div className="comment-replies">
            {comment.replies.map((r) => (
              <CommentItem
                key={r.id}
                comment={r}
                chapterId={chapterId}
                workId={workId}
                currentUserId={currentUserId}
                signedIn={signedIn}
                depth={depth + 1}
              />
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}

export function CommentThread(props: Props) {
  if (props.locked) {
    return (
      <div className="spoiler-shield">
        <p className="spoiler-shield-title">Spoiler shield is up</p>
        <p className="muted-note">
          This chapter is ahead of where you’ve marked yourself. Set{" "}
          <strong>I’m on this chapter</strong> when you arrive, and the notes
          will clear.
        </p>
      </div>
    );
  }

  const roots = props.comments.filter((c) => !c.parentId);
  const byParent = new Map<string, CommentNode[]>();
  for (const c of props.comments) {
    if (!c.parentId) continue;
    const list = byParent.get(c.parentId) || [];
    list.push(c);
    byParent.set(c.parentId, list);
  }

  function nest(node: CommentNode): CommentNode {
    const replies = (byParent.get(node.id) || []).map(nest);
    return { ...node, replies };
  }

  const tree = roots.map(nest);

  if (!tree.length) {
    return (
      <div className="empty-thread-card">
        <p className="empty-thread-title">The margins are blank</p>
        <p className="empty-thread">
          Drop the first note — a favorite line, a question, or a spoiler-safe
          take. Later readers will thank you.
        </p>
      </div>
    );
  }

  const showExampleDisclaimer = hasExampleNotes(props.comments);

  return (
    <div className="comment-thread">
      <p className="comment-thread-count">
        {props.comments.length} note{props.comments.length === 1 ? "" : "s"} in
        this chapter
      </p>
      {showExampleDisclaimer ? (
        <p className="example-disclaimer" role="note">
          Some notes here are <strong>examples</strong> we planted so empty
          chapters don’t feel silent — they’re labeled, and real club notes sit
          beside them once you post.
        </p>
      ) : null}
      {tree.map((c) => (
        <CommentItem key={c.id} comment={c} {...props} />
      ))}
    </div>
  );
}
