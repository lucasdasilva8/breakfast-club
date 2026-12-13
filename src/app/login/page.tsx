import Link from "next/link";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";

export const metadata = { title: "Join" };

export default function LoginPage() {
  return (
    <div className="page-shell auth-shell">
      <div className="auth-layout">
        <div className="auth-intro">
          <p className="hero-eyebrow">Membership</p>
          <h1 className="page-title">Pull up a chair</h1>
          <p className="section-intro">
            Sign in to leave chapter notes, reply in the margins, and keep a
            reading log. Browsing stays open to everyone.
          </p>
          <ul className="auth-perks">
            <li>Comment chapter by chapter</li>
            <li>Log want / reading / finished</li>
            <li>Jump back to your chapter</li>
          </ul>
          <p className="muted-note">
            Just looking around? <Link href="/search">Find a book</Link> without
            an account.
          </p>
        </div>
        <div className="auth-card">
          <Suspense fallback={<p className="muted-note">Loading…</p>}>
            <AuthForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
