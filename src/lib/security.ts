/** Shared auth + input hardening for Breakfast Club. */

import { cleanPublicName, containsBlockedLanguage } from "@/lib/profanity";

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 72; // bcrypt truncates beyond 72 bytes
export const NAME_MAX = 60;
export const EMAIL_MAX = 254;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Dummy bcrypt hash so failed logins still pay compare cost (timing). */
export const DUMMY_PASSWORD_HASH =
  "$2b$12$n1Jy2YG5D/HuSwy//m5.uO8SknpEiEkJHG72a01Q12h7jfqr9KJ7i";

export type PasswordCheck = { ok: true } | { ok: false; message: string };

export function validateEmail(email: string): PasswordCheck {
  const value = email.trim().toLowerCase();
  if (!value || value.length > EMAIL_MAX) {
    return { ok: false, message: "Enter a valid email address." };
  }
  if (!EMAIL_RE.test(value) || value.includes("..")) {
    return { ok: false, message: "Enter a valid email address." };
  }
  return { ok: true };
}

export function validatePassword(
  password: string,
  { forRegister = false }: { forRegister?: boolean } = {}
): PasswordCheck {
  if (!password) {
    return { ok: false, message: "Password is required." };
  }
  if (password.length > PASSWORD_MAX) {
    return {
      ok: false,
      message: `Password must be ${PASSWORD_MAX} characters or fewer.`,
    };
  }
  // Login: only enforce length floor so older accounts still work until they reset.
  if (!forRegister) {
    if (password.length < 6) {
      return { ok: false, message: "Password is too short." };
    }
    return { ok: true };
  }

  if (password.length < PASSWORD_MIN) {
    return {
      ok: false,
      message: `Password needs at least ${PASSWORD_MIN} characters.`,
    };
  }
  if (!/[A-Za-z]/.test(password)) {
    return { ok: false, message: "Password needs at least one letter." };
  }
  if (!/[0-9]/.test(password)) {
    return { ok: false, message: "Password needs at least one number." };
  }
  if (/\s/.test(password)) {
    return { ok: false, message: "Password can’t contain spaces." };
  }
  return { ok: true };
}

export function sanitizeDisplayName(name: string | undefined | null): string | null {
  if (!name) return null;
  const checked = cleanPublicName(name, NAME_MAX, "");
  if (!checked.ok || !checked.value) return null;
  return checked.value;
}

/** Strip control chars from user-authored text; keep newlines for posts. */
export function sanitizeUserText(value: string, max: number): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max);
}

/** Like sanitizeUserText, but rejects blocked language (names, short labels). */
export function sanitizePublicLabel(value: string, max: number): string | null {
  const cleaned = sanitizeUserText(value, max);
  if (!cleaned) return null;
  if (containsBlockedLanguage(cleaned)) return null;
  return cleaned;
}

export { cleanPublicName, containsBlockedLanguage };

/** Only allow same-site relative paths (blocks open redirects). */
export function safeCallbackUrl(raw: string | null | undefined, fallback = "/"): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback;
  if (trimmed.includes("://") || trimmed.includes("\\")) return fallback;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return fallback;
  return trimmed.slice(0, 512);
}

type Bucket = { count: number; resetAt: number };

const authBuckets = new Map<string, Bucket>();

const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_PER_KEY = 12;

function pruneBuckets(now: number) {
  if (authBuckets.size < 500) return;
  for (const [key, bucket] of authBuckets) {
    if (bucket.resetAt <= now) authBuckets.delete(key);
  }
}

/** Sliding fixed-window limiter for login/register attempts. */
export function checkAuthRateLimit(keys: string[]): {
  allowed: boolean;
  retryAfterSec: number;
} {
  const now = Date.now();
  pruneBuckets(now);
  let retryAfterSec = 0;

  for (const key of keys) {
    const bucket = authBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      authBuckets.set(key, { count: 1, resetAt: now + AUTH_WINDOW_MS });
      continue;
    }
    if (bucket.count >= AUTH_MAX_PER_KEY) {
      retryAfterSec = Math.max(
        retryAfterSec,
        Math.ceil((bucket.resetAt - now) / 1000)
      );
      continue;
    }
    bucket.count += 1;
  }

  if (retryAfterSec > 0) {
    return { allowed: false, retryAfterSec };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function clearAuthRateLimit(keys: string[]) {
  for (const key of keys) authBuckets.delete(key);
}

export function clientIpFromHeaders(headerList: Headers): string {
  const forwarded = headerList.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = headerList.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "unknown";
}
