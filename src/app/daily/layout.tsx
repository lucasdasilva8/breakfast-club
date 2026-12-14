import Link from "next/link";
import { Press_Start_2P } from "next/font/google";
import "../shelfle.css";

const pixel = Press_Start_2P({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-pixel",
  display: "swap",
});

export default function DailyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`shelfle-root ${pixel.variable}`}>
      <Link href="/" className="shelfle-exit">
        ← Club
      </Link>
      {children}
    </div>
  );
}
