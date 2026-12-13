import { deleteComment } from "@/lib/actions";
import { CommentForm } from "@/components/CommentForm";

type CommentNode = {
  id: string;
  body: string;
  createdAt: Date;
  userId: string;
  parentId: string | null;
  user: { name: string | null; email: string | null };
  replies?: CommentNode[];
};

type Props = {
  comments: CommentNode[];
  chapterId: string;
  workId: string;
  currentUserId?: string | null;
  signedIn: boolean;
};

function formatDate(d: Date) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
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

  return (
    <article className={`comment-item depth-${Math.min(depth, 3)}`}>
      <header className="comment-meta">
        <strong>{displayName}</strong>
        <time dateTime={comment.createdAt.toISOString()}>
          {formatDate(comment.createdAt)}
        </time>
      </header>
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
    </article>
  );
}

export function CommentThread(props: Props) {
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
      <p className="empty-thread">
        No comments yet — be the first to leave a note in the margin.
      </p>
    );
  }

  return (
    <div className="comment-thread">
      {tree.map((c) => (
        <CommentItem key={c.id} comment={c} {...props} />
      ))}
    </div>
  );
}
