import Link from "next/link";

export const metadata = { title: "Top books" };

export default function TopPage() {
  return (
    <div className="page-shell">
      <h1 className="page-title">Top books</h1>
      <p className="section-intro">
        Weekly rankings overall and by category are on the way. For now, see{" "}
        <Link href="/#this-week">top commented this week</Link> on the home
        page.
      </p>
    </div>
  );
}
