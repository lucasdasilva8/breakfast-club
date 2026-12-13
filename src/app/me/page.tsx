import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

export default async function MePage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/me");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      _count: { select: { comments: true, bookLogs: true } },
    },
  });

  if (!user) redirect("/login");

  return (
    <div className="page-shell">
      <h1 className="page-title">{user.name || "Reader"}</h1>
      <p className="section-intro">
        {user.email}
        {user.image ? " · signed in with linked account" : null}
      </p>
      <p className="muted-note">
        {user._count.bookLogs} book{user._count.bookLogs === 1 ? "" : "s"} on your
        shelves · {user._count.comments} margin note
        {user._count.comments === 1 ? "" : "s"}
      </p>
      <div className="cta-row" style={{ marginTop: "1.5rem" }}>
        <Link href="/library" className="btn-primary">
          My library
        </Link>
        <Link href="/search" className="btn-secondary">
          Find a book
        </Link>
      </div>
    </div>
  );
}
