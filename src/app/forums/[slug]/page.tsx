import Link from "next/link";
import { notFound } from "next/navigation";
import { CreatePostForm } from "@/components/CreatePostForm";
import { ensureDefaultForums } from "@/lib/forums";
import { prisma } from "@/lib/prisma";
import { getSessionSafe } from "@/lib/session";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  await ensureDefaultForums();
  const forum = await prisma.forum.findUnique({ where: { slug } });
  return { title: forum?.name || "Forum" };
}

export default async function ForumPage({ params }: Props) {
  const { slug } = await params;
  const session = await getSessionSafe();
  await ensureDefaultForums();

  const forum = await prisma.forum.findUnique({
    where: { slug },
    include: {
      createdBy: { select: { name: true } },
      posts: {
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { name: true, email: true } },
          _count: { select: { comments: true } },
        },
      },
    },
  });
  if (!forum) notFound();

  return (
    <div className="page-shell">
      <p className="breadcrumb">
        <Link href="/forums">Forums</Link> / {forum.name}
      </p>
      <p className="hero-eyebrow">{forum.genre}</p>
      <h1 className="page-title">{forum.name}</h1>
      <p className="section-intro">{forum.description}</p>

      <section className="section" style={{ borderTop: "none", paddingTop: 0 }}>
        <h2>New thread</h2>
        {session?.user ? (
          <CreatePostForm forumId={forum.id} slug={forum.slug} />
        ) : (
          <p className="empty-state">
            <Link href={`/login?callbackUrl=/forums/${forum.slug}`}>
              Sign in
            </Link>{" "}
            to start a thread.
          </p>
        )}
      </section>

      <section className="section">
        <h2>Threads</h2>
        {forum.posts.length ? (
          <div className="forum-list">
            {forum.posts.map((post) => (
              <Link
                key={post.id}
                href={`/forums/${forum.slug}/posts/${post.id}`}
                className="forum-row"
              >
                <div>
                  <h3>{post.title}</h3>
                  <p>
                    {(post.user.name || post.user.email || "Reader") +
                      " · " +
                      new Intl.DateTimeFormat("en", {
                        month: "short",
                        day: "numeric",
                      }).format(post.createdAt)}
                  </p>
                </div>
                <span className="forum-count">
                  {post._count.comments} repl
                  {post._count.comments === 1 ? "y" : "ies"}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="empty-state">No threads yet — open the first one.</p>
        )}
      </section>
    </div>
  );
}
