import Link from "next/link";
import { CreateForumForm } from "@/components/CreateForumForm";
import { listForums } from "@/lib/forums";
import { getSessionSafe } from "@/lib/session";

export const metadata = { title: "Forums" };
export const dynamic = "force-dynamic";

export default async function ForumsPage() {
  const session = await getSessionSafe();
  const forums = await listForums();

  const byGenre = new Map<string, typeof forums>();
  for (const forum of forums) {
    const list = byGenre.get(forum.genre) || [];
    list.push(forum);
    byGenre.set(forum.genre, list);
  }

  return (
    <div className="page-shell">
      <div className="section-head">
        <div>
          <p className="hero-eyebrow">Community</p>
          <h1 className="page-title">Book forums</h1>
          <p className="section-intro">
            Genre boards and club-made spaces — more Reddit than chapter notes.
            Pick a room, start a thread, talk books.
          </p>
        </div>
        {session?.user ? (
          <Link href="/forums#new-forum" className="btn-primary">
            New forum →
          </Link>
        ) : (
          <Link href="/login?callbackUrl=/forums" className="btn-secondary">
            Sign in to create
          </Link>
        )}
      </div>

      {[...byGenre.entries()].map(([genre, list]) => (
        <section key={genre} className="shelf-block">
          <h2>{genre}</h2>
          <div className="forum-list">
            {list.map((forum) => (
              <Link
                key={forum.id}
                href={`/forums/${forum.slug}`}
                className="forum-row"
              >
                <div>
                  <h3>{forum.name}</h3>
                  <p>{forum.description}</p>
                  {forum.createdBy?.name ? (
                    <span className="book-row-meta">
                      Started by {forum.createdBy.name}
                    </span>
                  ) : (
                    <span className="book-row-meta">Club board</span>
                  )}
                </div>
                <span className="forum-count">
                  {forum._count.posts} post{forum._count.posts === 1 ? "" : "s"}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}

      <section className="section" id="new-forum">
        <h2>Start a forum</h2>
        <p className="section-intro">
          Make a board for a genre, a book club vibe, or a niche shelf — as long
          as it’s about reading.
        </p>
        {session?.user ? (
          <CreateForumForm />
        ) : (
          <p className="empty-state">
            <Link href="/login?callbackUrl=/forums#new-forum">Sign in</Link> to
            create a new forum.
          </p>
        )}
      </section>
    </div>
  );
}
