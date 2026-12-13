import Link from "next/link";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";

export const metadata = { title: "Join" };

export default function LoginPage() {
  return (
    <div className="page-shell auth-shell">
      <div className="auth-stage">
        <div className="auth-stage-card">
          <div className="auth-stage-copy">
            <p className="hero-eyebrow">Membership</p>
            <h1 className="auth-stage-title">Pull up a chair</h1>
            <p className="auth-stage-lede">
              Sign in to leave chapter notes, rate books, and keep a reading
              log. Browsing stays open to everyone.
            </p>
            <ul className="auth-perks">
              <li>Comment chapter by chapter</li>
              <li>Log want / reading / finished</li>
              <li>Rate and suggest titles to the club</li>
            </ul>
          </div>

          <div className="auth-card">
            <Suspense fallback={<p className="muted-note">Loading…</p>}>
              <AuthForm />
            </Suspense>
          </div>

          <p className="auth-stage-foot muted-note">
            Just looking around? <Link href="/search">Browse the shelf</Link>{" "}
            without an account.
          </p>
        </div>
      </div>
    </div>
  );
}
