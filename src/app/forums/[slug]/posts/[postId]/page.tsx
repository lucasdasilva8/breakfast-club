import Link from "next/link";
import { notFound } from "next/navigation";
import { ForumCommentForm } from "@/components/ForumCommentForm";
import { prisma } from "@/lib/prisma";
import { getSessionSafe } from "@/lib/session";

type Props = {
  params: Promise<{ slug: string; postId: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { postId } = await params;
  const post = await prisma.forumPost.findUnique({ where: { id: postId } });
  return { title: post?.title || "Thread" };
}

export default async function ForumPostPage({ params }: Props) {
  const { slug, postId } = await params;
  const session = await getSessionSafe();

  const post = await prisma.forumPost.findUnique({
    where: { id: postId },
    include: {
      forum: true,
      user: { select: { name: true, email: true } },
      comments: {
        orderBy: { createdAt: "asc" },
        include: { user: { select: { name: true, email: true } } },
      },
    },
  });

  if (!post || post.forum.slug !== slug) notFound();

  const roots = post.comments.filter((c) => !c.parentId);
  const byParent = new Map<string, typeof post.comments>();
  for (const c of post.comments) {
    if (!c.parentId) continue;
    const list = byParent.get(c.parentId) || [];
    list.push(c);
    byParent.set(c.parentId, list);
  }

  function formatDate(d: Date) {
    return new Intl.DateTimeFormat("en", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(d);
  }

  return (
    <div className="page-shell">
      <p className="breadcrumb">
        <Link href="/forums">Forums</Link> /{" "}
        <Link href={`/forums/${slug}`}>{post.forum.name}</Link> / thread
      </p>
      <article className="forum-post">
        <h1 className="page-title">{post.title}</h1>
        <p className="muted-note">
          {(post.user.name || post.user.email || "Reader") +
            " · " +
            formatDate(post.createdAt)}
        </p>
        <p className="forum-post-body">{post.body}</p>
      </article>

      <section className="section">
        <h2>Replies</h2>
        <ForumCommentForm
          postId={post.id}
          slug={slug}
          signedIn={Boolean(session?.user)}
        />
        <div className="comment-thread">
          {roots.length === 0 ? (
            <p className="empty-thread">No replies yet.</p>
          ) : (
            roots.map((comment) => (
              <article key={comment.id} className="comment-item">
                <header className="comment-meta">
                  <strong>
                    {comment.user.name || comment.user.email || "Reader"}
                  </strong>
                  <time dateTime={comment.createdAt.toISOString()}>
                    {formatDate(comment.createdAt)}
                  </time>
                </header>
                <p className="comment-body">{comment.body}</p>
                {session?.user ? (
                  <details className="reply-details">
                    <summary>Reply</summary>
                    <ForumCommentForm
                      postId={post.id}
                      slug={slug}
                      parentId={comment.id}
                      signedIn
                      placeholder="Reply…"
                    />
                  </details>
                ) : null}
                {(byParent.get(comment.id) || []).map((reply) => (
                  <article
                    key={reply.id}
                    className="comment-item depth-1"
                    style={{ marginTop: "0.75rem" }}
                  >
                    <header className="comment-meta">
                      <strong>
                        {reply.user.name || reply.user.email || "Reader"}
                      </strong>
                      <time dateTime={reply.createdAt.toISOString()}>
                        {formatDate(reply.createdAt)}
                      </time>
                    </header>
                    <p className="comment-body">{reply.body}</p>
                  </article>
                ))}
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
