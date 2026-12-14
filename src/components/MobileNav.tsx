"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

type Props = {
  signedIn: boolean;
  displayName?: string | null;
  signOutAction: () => Promise<void>;
};

const LINKS = [
  { href: "/search", label: "Browse", icon: "⌕" },
  { href: "/forums", label: "Chapters", icon: "¶" },
  { href: "/library", label: "Library", icon: "☰" },
  { href: "/friends", label: "Friends", icon: "⚘" },
  { href: "/suggest", label: "Suggest", icon: "✎" },
  { href: "/#how-it-works", label: "How it works", icon: "?" },
] as const;

export function MobileNav({ signedIn, displayName, signOutAction }: Props) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("nav-open");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("nav-open");
    };
  }, [open]);

  return (
    <>
      <nav className="site-nav site-nav-desktop" aria-label="Main">
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="nav-icon-link"
            data-tip={link.label}
            title={link.label}
            aria-label={link.label}
          >
            <span className="nav-icon" aria-hidden>
              {link.icon}
            </span>
            <span className="nav-label">{link.label}</span>
          </Link>
        ))}
        {signedIn ? (
          <>
            <Link
              href="/me"
              className="nav-cta nav-icon-link"
              data-tip={displayName ? `Profile · ${displayName}` : "Profile"}
              title={displayName ? `Profile · ${displayName}` : "Profile"}
              aria-label="Profile"
            >
              <span className="nav-icon" aria-hidden>
                ◉
              </span>
              <span className="nav-label">{displayName || "Profile"}</span>
            </Link>
            <form action={signOutAction}>
              <button
                type="submit"
                className="nav-button nav-icon-link"
                data-tip="Sign out"
                title="Sign out"
                aria-label="Sign out"
              >
                <span className="nav-icon" aria-hidden>
                  ⎋
                </span>
                <span className="nav-label">Sign out</span>
              </button>
            </form>
          </>
        ) : (
          <Link
            href="/login"
            className="btn-primary btn-compact nav-icon-link"
            data-tip="Join the club"
            title="Join the club"
            aria-label="Join the club"
          >
            <span className="nav-icon" aria-hidden>
              →
            </span>
            <span className="nav-label">Join</span>
          </Link>
        )}
      </nav>

      <button
        type="button"
        className="nav-toggle"
        aria-expanded={open}
        aria-controls="mobile-nav-panel"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
        <span className={`nav-toggle-bars${open ? " open" : ""}`} aria-hidden>
          <span />
          <span />
          <span />
        </span>
      </button>

      <div
        id="mobile-nav-panel"
        className={`mobile-nav-panel${open ? " open" : ""}`}
      >
        <nav className="mobile-nav-links" aria-label="Mobile">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
            >
              <span className="mobile-nav-icon" aria-hidden>
                {link.icon}
              </span>
              {link.label}
            </Link>
          ))}
          {signedIn ? (
            <>
              <Link href="/me" onClick={() => setOpen(false)}>
                <span className="mobile-nav-icon" aria-hidden>
                  ◉
                </span>
                {displayName || "Profile"}
              </Link>
              <form action={signOutAction}>
                <button type="submit" className="mobile-nav-signout">
                  Sign out
                </button>
              </form>
            </>
          ) : (
            <Link
              href="/login"
              className="btn-primary"
              onClick={() => setOpen(false)}
            >
              Join the club →
            </Link>
          )}
        </nav>
      </div>

      {open ? (
        <button
          type="button"
          className="mobile-nav-backdrop"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
