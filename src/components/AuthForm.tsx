"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  PASSWORD_MAX,
  PASSWORD_MIN,
  safeCallbackUrl,
  validateEmail,
  validatePassword,
} from "@/lib/security";

export function AuthForm() {
  const router = useRouter();
  const params = useSearchParams();
  const callbackUrl = safeCallbackUrl(params.get("callbackUrl"), "/");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") || "").trim();
    const password = String(fd.get("password") || "");
    const name = String(fd.get("name") || "").trim();

    const emailCheck = validateEmail(email);
    if (!emailCheck.ok) {
      setPending(false);
      setError(emailCheck.message);
      return;
    }

    const passwordCheck = validatePassword(password, {
      forRegister: mode === "register",
    });
    if (!passwordCheck.ok) {
      setPending(false);
      setError(passwordCheck.message);
      return;
    }

    const res = await signIn("credentials", {
      email,
      password,
      name,
      mode,
      redirect: false,
    });
    setPending(false);

    if (res?.error) {
      setError(
        mode === "register"
          ? "Could not create that account — try another email, a stronger password, or sign in if you already joined."
          : "That email and password didn’t match. Try again, or wait a bit if you’ve tried too many times."
      );
      return;
    }

    // New accounts land on profile setup unless they were headed somewhere
    router.push(
      mode === "register" && callbackUrl === "/" ? "/me" : callbackUrl
    );
    router.refresh();
  }

  return (
    <div className="auth-panel">
      <div className="auth-tabs" role="tablist" aria-label="Account">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login"}
          className={mode === "login" ? "auth-tab active" : "auth-tab"}
          onClick={() => {
            setMode("login");
            setError(null);
          }}
        >
          Sign in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "register"}
          className={mode === "register" ? "auth-tab active" : "auth-tab"}
          onClick={() => {
            setMode("register");
            setError(null);
          }}
        >
          Join
        </button>
      </div>

      <form className="auth-form" onSubmit={onSubmit}>
        {mode === "register" ? (
          <label>
            Name
            <input
              name="name"
              type="text"
              autoComplete="name"
              maxLength={60}
              placeholder="What should we call you?"
            />
          </label>
        ) : null}
        <label>
          Email
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            maxLength={254}
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
          />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            required
            minLength={mode === "register" ? PASSWORD_MIN : 6}
            maxLength={PASSWORD_MAX}
            autoComplete={
              mode === "register" ? "new-password" : "current-password"
            }
            placeholder={
              mode === "register"
                ? `At least ${PASSWORD_MIN} characters`
                : "Your password"
            }
          />
        </label>
        {mode === "register" ? (
          <p className="auth-hint">
            Use {PASSWORD_MIN}+ characters with at least one letter and one
            number. Avoid spaces.
          </p>
        ) : null}
        {error ? <p className="auth-error" role="alert">{error}</p> : null}
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending
            ? "One moment…"
            : mode === "login"
              ? "Sign in →"
              : "Create account →"}
        </button>
      </form>
    </div>
  );
}
