"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

type Props = {
  signedIn: boolean;
  displayName?: string | null;
  signOutAction: () => Promise<void>;
  pendingRequests?: number;
};

const LINKS = [
  { href: "/search", label: "Browse" },
  { href: "/daily", label: "Shelfle" },
  { href: "/forums", label: "Chapters" },
  { href: "/library", label: "Library" },
  { href: "/friends", label: "Friends" },
  { href: "/suggest", label: "Suggest" },
  { href: "/#how-it-works", label: "How it works" },
] as const;

export function MobileNav({
  signedIn,
  displayName,
  signOutAction,
  pendingRequests = 0,
}: Props) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const badge = (href: string) =>
    href === "/friends" && pendingRequests > 0 ? (
      <span
        className="nav-badge"
        aria-label={`${pendingRequests} pending friend requests`}
      >
        {pendingRequests}
      </span>
    ) : null;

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
          <Link key={link.href} href={link.href}>
            {link.label}
            {badge(link.href)}
          </Link>
        ))}
        {signedIn ? (
          <>
            <Link href="/me" className="nav-cta">
              {displayName || "Profile"}
            </Link>
            <form action={signOutAction}>
              <button type="submit" className="nav-button">
                Sign out
              </button>
            </form>
          </>
        ) : (
          <Link href="/login" className="btn-primary btn-compact">
            Join →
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
            <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>
              {link.label}
              {badge(link.href)}
            </Link>
          ))}
          {signedIn ? (
            <>
              <Link href="/me" onClick={() => setOpen(false)}>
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
