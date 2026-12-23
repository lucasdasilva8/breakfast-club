import Link from "next/link";
import { redirect } from "next/navigation";
import { BookCover } from "@/components/BookCover";
import { CopyProfileLink } from "@/components/CopyProfileLink";
import { FriendFeed } from "@/components/FriendFeed";
import { RemoveFriend } from "@/components/RemoveFriend";
import {
  cancelFriendRequest,
  respondFriendRequest,
  sendFriendRequest,
} from "@/lib/actions";
import { listFriendActivity } from "@/lib/activity";
import { auth } from "@/lib/auth";
import { listAcceptedFriends, searchReaders } from "@/lib/friends";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "Friends" };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ q?: string }> };

export default async function FriendsPage({ searchParams }: Props) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/friends");
  }

  const userId = session.user.id;
  const { q = "" } = await searchParams;

  const [friends, incoming, outgoing, results] = await Promise.all([
    listAcceptedFriends(userId),
    prisma.friendship.findMany({
      where: { toUserId: userId, status: "PENDING" },
      include: {
        fromUser: {
          select: { id: true, name: true, bio: true, image: true },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.friendship.findMany({
      where: { fromUserId: userId, status: "PENDING" },
      include: {
        toUser: { select: { id: true, name: true, bio: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    searchReaders(q, userId),
  ]);

  const readingByUser = friends.length
    ? await prisma.bookLog.findMany({
        where: {
          userId: { in: friends.map((f) => f.id) },
          status: "READING",
        },
        include: {
          book: {
            select: {
              title: true,
              coverUrl: true,
              openLibraryWorkId: true,
            },
          },
        },
        orderBy: { updatedAt: "desc" },
      })
    : [];

  const feed = await listFriendActivity(friends.map((f) => f.id));

  const readingMap = new Map<string, (typeof readingByUser)[number]>();
  for (const log of readingByUser) {
    if (!readingMap.has(log.userId)) readingMap.set(log.userId, log);
  }

  return (
    <div className="page-shell friends-page">
      <header className="friends-hero">
        <div>
          <p className="hero-eyebrow">Your circle</p>
          <h1 className="page-title">Friends</h1>
          <p className="section-intro">
            Find readers, swap captions, and cheer what they’re in the middle
            of.
          </p>
        </div>
        <div className="cta-row">
          <CopyProfileLink userId={userId} />
          <Link href={`/readers/${userId}`} className="btn-secondary">
            My public profile →
          </Link>
        </div>
      </header>

      <section className="friends-search game-panel">
        <h2>Find people</h2>
        <form className="friends-search-form" method="get">
          <label>
            Name or caption
            <input
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Try a first name…"
              minLength={2}
            />
          </label>
          <button type="submit" className="btn-primary">
            Search
          </button>
        </form>
        {q.trim().length >= 2 ? (
          results.length ? (
            <ul className="friend-result-list">
              {results.map((person) => (
                <li key={person.id}>
                  <Link href={`/readers/${person.id}`} className="friend-result">
                    <div>
                      <strong>{person.name || "Reader"}</strong>
                      {person.bio ? <span>“{person.bio}”</span> : null}
                      {person.favoriteBook ? (
                        <em>Fav: {person.favoriteBook.title}</em>
                      ) : null}
                    </div>
                  </Link>
                  {person.friendStatus === "friends" ? (
                    <span className="friend-status-pill">Friends</span>
                  ) : person.friendStatus === "pending_out" ? (
                    <form action={cancelFriendRequest}>
                      <input
                        type="hidden"
                        name="friendshipId"
                        value={person.friendshipId || ""}
                      />
                      <button type="submit" className="btn-secondary btn-compact">
                        Cancel
                      </button>
                    </form>
                  ) : person.friendStatus === "pending_in" &&
                    person.friendshipId ? (
                    <form action={respondFriendRequest} className="cta-row">
                      <input
                        type="hidden"
                        name="friendshipId"
                        value={person.friendshipId}
                      />
                      <button
                        type="submit"
                        name="decision"
                        value="accept"
                        className="btn-primary btn-compact"
                      >
                        Accept
                      </button>
                      <button
                        type="submit"
                        name="decision"
                        value="decline"
                        className="btn-secondary btn-compact"
                      >
                        Decline
                      </button>
                    </form>
                  ) : (
                    <form action={sendFriendRequest}>
                      <input type="hidden" name="toUserId" value={person.id} />
                      <button type="submit" className="btn-secondary btn-compact">
                        Add
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted-note">No readers matched “{q}”.</p>
          )
        ) : (
          <p className="muted-note">Type at least 2 letters to search.</p>
        )}
      </section>

      {incoming.length ? (
        <section className="section">
          <h2>Requests</h2>
          <ul className="friend-request-list">
            {incoming.map((req) => (
              <li key={req.id}>
                <Link href={`/readers/${req.fromUser.id}`}>
                  <strong>{req.fromUser.name || "Reader"}</strong>
                  {req.fromUser.bio ? <span>“{req.fromUser.bio}”</span> : null}
                </Link>
                <form action={respondFriendRequest} className="cta-row">
                  <input type="hidden" name="friendshipId" value={req.id} />
                  <button
                    type="submit"
                    name="decision"
                    value="accept"
                    className="btn-primary btn-compact"
                  >
                    Accept
                  </button>
                  <button
                    type="submit"
                    name="decision"
                    value="decline"
                    className="btn-secondary btn-compact"
                  >
                    Decline
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {outgoing.length ? (
        <section className="section">
          <h2>Waiting on</h2>
          <ul className="friend-chip-row">
            {outgoing.map((req) => (
              <li key={req.id}>
                <Link href={`/readers/${req.toUser.id}`} className="friend-chip">
                  <strong>{req.toUser.name || "Reader"}</strong>
                  <span>Pending</span>
                </Link>
                <form action={cancelFriendRequest}>
                  <input type="hidden" name="friendshipId" value={req.id} />
                  <button type="submit" className="btn-secondary btn-compact">
                    Cancel
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Your friends</h2>
            <p className="section-intro">
              {friends.length
                ? `${friends.length} reader${friends.length === 1 ? "" : "s"}`
                : "Add someone to see their reading here."}
            </p>
          </div>
        </div>
        {friends.length ? (
          <ul className="friend-card-grid">
            {friends.map((friend) => {
              const reading = readingMap.get(friend.id);
              return (
                <li key={friend.id}>
                  <Link href={`/readers/${friend.id}`} className="friend-card">
                    <div className="friend-card-top">
                      <strong>{friend.name || "Reader"}</strong>
                      {friend.bio ? <p>“{friend.bio}”</p> : null}
                    </div>
                    {reading ? (
                      <div className="friend-card-reading">
                        <BookCover
                          title={reading.book.title}
                          coverUrl={reading.book.coverUrl}
                          size="sm"
                        />
                        <div>
                          <span className="reader-spot-label">Reading</span>
                          <em>{reading.book.title}</em>
                        </div>
                      </div>
                    ) : friend.favoriteBook ? (
                      <div className="friend-card-reading">
                        <BookCover
                          title={friend.favoriteBook.title}
                          coverUrl={friend.favoriteBook.coverUrl}
                          size="sm"
                        />
                        <div>
                          <span className="reader-spot-label">Favorite</span>
                          <em>{friend.favoriteBook.title}</em>
                        </div>
                      </div>
                    ) : (
                      <p className="muted-note">No current pick listed.</p>
                    )}
                  </Link>
                  <RemoveFriend
                    friendId={friend.id}
                    name={friend.name || "this reader"}
                  />
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="empty-state">
            Search above, or copy your profile link and send it to someone.
          </p>
        )}
      </section>

      {friends.length ? (
        <section className="section">
          <h2>What friends are reading</h2>
          <FriendFeed entries={feed} />
        </section>
      ) : null}
    </div>
  );
}
