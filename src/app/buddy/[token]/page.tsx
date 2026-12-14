import Link from "next/link";
import { notFound } from "next/navigation";
import { BookCover } from "@/components/BookCover";
import { joinBuddyInvite } from "@/lib/actions";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Props = {
  params: Promise<{ token: string }>;
};

export default async function BuddyInvitePage({ params }: Props) {
  const { token } = await params;
  const session = await auth();
  const invite = await prisma.buddyInvite.findUnique({
    where: { token },
    include: {
      book: true,
      host: { select: { name: true } },
      members: true,
    },
  });
  if (!invite) notFound();

  const alreadyIn = session?.user?.id
    ? invite.members.some((m) => m.userId === session.user!.id)
    : false;

  return (
    <div className="page-shell">
      <div className="buddy-join">
        <BookCover
          title={invite.book.title}
          coverUrl={invite.book.coverUrl}
          size="md"
        />
        <div>
          <p className="hero-eyebrow">Buddy read invite</p>
          <h1 className="page-title">{invite.book.title}</h1>
          <p className="authors">{invite.book.authors}</p>
          <p className="section-intro">
            {invite.host.name || "A club member"} invited you to read together
            at your own pace. You’ll get a quiet ping when a buddy reaches a
            chapter you commented on.
          </p>
          <p className="muted-note">
            {invite.members.length} reader
            {invite.members.length === 1 ? "" : "s"} on this invite.
          </p>

          {alreadyIn ? (
            <Link
              href={`/books/${invite.book.openLibraryWorkId}`}
              className="btn-primary"
            >
              Open the book →
            </Link>
          ) : (
            <form action={joinBuddyInvite}>
              <input type="hidden" name="token" value={token} />
              <button type="submit" className="btn-primary">
                {session?.user ? "Join this buddy read →" : "Sign in to join →"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
