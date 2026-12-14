import Link from "next/link";

export default function DailyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="shelfle-root">
      <Link href="/" className="shelfle-exit">
        ← Club
      </Link>
      {children}
    </div>
  );
}
