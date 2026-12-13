/** Turn Open Library cover URLs into same-origin proxied URLs (CDN blocks hotlinks). */

const OL_COVER =
  /^https:\/\/covers\.openlibrary\.org\/b\/(?:id|olid)\/[A-Za-z0-9_-]+-[SML]\.jpe?g$/i;

export function isAllowedCoverUrl(url: string) {
  return OL_COVER.test(url.trim());
}

export function proxiedCoverUrl(coverUrl?: string | null): string | null {
  if (!coverUrl) return null;
  const trimmed = coverUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/api/covers")) return trimmed;
  if (!isAllowedCoverUrl(trimmed)) return null;
  return `/api/covers?u=${encodeURIComponent(trimmed)}`;
}

export function coverIdFromUrl(coverUrl?: string | null): string | null {
  if (!coverUrl) return null;
  const m = coverUrl.match(/\/b\/id\/(\d+)-([SML])\.jpe?g/i);
  return m ? m[1] : null;
}
