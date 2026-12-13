import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="page-shell">
      <div className="auth-card">
        <h1>Sign in</h1>
        <p className="muted-note">
          Create an account with email to comment and keep a reading log.
        </p>
        <Suspense fallback={<p className="muted-note">Loading…</p>}>
          <AuthForm />
        </Suspense>
      </div>
    </div>
  );
}
