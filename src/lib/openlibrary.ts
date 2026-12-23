import type { OpenLibraryDoc } from "@/lib/types";

const OL = "https://openlibrary.org";

export function workIdFromKey(key: string) {
  return key.replace("/works/", "").replace(/^works\//, "");
}

export function coverUrlFromId(coverId?: number, size: "S" | "M" | "L" = "M") {
  if (!coverId || coverId < 1) return null;
  return `https://covers.openlibrary.org/b/id/${coverId}-${size}.jpg`;
}

function extractDescription(raw: unknown): string {
  if (!raw) return "";
  if (typeof raw === "string") return raw.trim();
  if (
    typeof raw === "object" &&
    raw !== null &&
    "value" in raw &&
    typeof (raw as { value: unknown }).value === "string"
  ) {
    return ((raw as { value: string }).value || "").trim();
  }
  return "";
}

function extractYear(raw: unknown): number | null {
  if (typeof raw === "number" && raw > 1000 && raw < 2100) return raw;
  if (typeof raw === "string") {
    const m = raw.match(/\b(1[5-9]\d{2}|20\d{2})\b/);
    if (m) return Number(m[1]);
  }
  return null;
}

export async function searchBooks(query: string, limit = 20) {
  const url = new URL(`${OL}/search.json`);
  url.searchParams.set("q", query);
  url.searchParams.set("limit", String(limit));
  url.searchParams.set(
    "fields",
    "key,title,author_name,cover_i,subject,number_of_pages_median,first_publish_year"
  );

  const res = await fetch(url.toString(), {
    next: { revalidate: 3600 },
  });
  if (!res.ok) throw new Error("Open Library search failed");
  const data = (await res.json()) as { docs: OpenLibraryDoc[] };
  return data.docs.filter((d) => d.key?.includes("/works/"));
}

export type RichSearchDoc = OpenLibraryDoc & {
  edition_count?: number;
  ratings_count?: number;
  ratings_average?: number;
  want_to_read_count?: number;
  language?: string[];
  place?: string[];
  person?: string[];
};

/** Richer search for Shelfle open-answer validation + familiarity tiers. */
export async function searchBooksRich(query: string, limit = 8) {
  const url = new URL(`${OL}/search.json`);
  url.searchParams.set("q", query);
  url.searchParams.set("limit", String(Math.min(limit, 10)));
  url.searchParams.set(
    "fields",
    [
      "key",
      "title",
      "author_name",
      "cover_i",
      "subject",
      "place",
      "person",
      "language",
      "number_of_pages_median",
      "first_publish_year",
      "edition_count",
      "ratings_count",
      "ratings_average",
      "want_to_read_count",
    ].join(",")
  );

  const res = await fetch(url.toString(), {
    next: { revalidate: 1800 },
    signal: AbortSignal.timeout(1400),
  });
  if (!res.ok) throw new Error("Open Library search failed");
  const data = (await res.json()) as { docs: RichSearchDoc[] };
  return (data.docs || []).filter((d) => d.key?.includes("/works/") && d.title);
}

export async function fetchWork(workId: string) {
  const res = await fetch(`${OL}/works/${workId}.json`, {
    next: { revalidate: 86400 },
  });
  if (!res.ok) return null;
  const data = await res.json();
  const authors: string[] = [];
  if (Array.isArray(data.authors)) {
    for (const a of data.authors.slice(0, 3)) {
      const authorKey = a?.author?.key;
      if (!authorKey) continue;
      try {
        const ar = await fetch(`${OL}${authorKey}.json`, {
          next: { revalidate: 86400 },
        });
        if (ar.ok) {
          const ad = await ar.json();
          if (ad.name) authors.push(ad.name);
        }
      } catch {
        /* ignore author fetch errors */
      }
    }
  }

  let coverUrl: string | null = null;
  if (Array.isArray(data.covers) && data.covers[0] > 0) {
    coverUrl = coverUrlFromId(data.covers[0], "L");
  }

  const subjects = Array.isArray(data.subjects)
    ? data.subjects
        .slice(0, 24)
        .map((s: string | { name?: string }) =>
          typeof s === "string" ? s : s.name || ""
        )
    : [];

  const title =
    typeof data.title === "string"
      ? data.title
      : data.title?.value || "Untitled";

  const description = extractDescription(data.description).slice(0, 2000);
  const publishedYear =
    extractYear(data.first_publish_date) ||
    extractYear(data.created?.value) ||
    null;

  return {
    openLibraryWorkId: workId,
    title,
    authors: authors.length ? authors.join(", ") : "Unknown author",
    coverUrl,
    description,
    subjects: subjects.filter(Boolean),
    publishedYear,
  };
}

/** Median page count for a work; null when Open Library can’t be reached. */
export async function fetchPageCount(workId: string): Promise<number | null> {
  const url = new URL(`${OL}/search.json`);
  url.searchParams.set("q", `key:/works/${workId}`);
  url.searchParams.set("fields", "number_of_pages_median");
  url.searchParams.set("limit", "1");
  try {
    const res = await fetch(url.toString(), {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { docs?: OpenLibraryDoc[] };
    return data.docs?.[0]?.number_of_pages_median || 0;
  } catch {
    return null;
  }
}

export function estimateChapterCount(pages?: number) {
  if (!pages || pages < 1) return 20;
  const estimate = Math.round(pages / 12);
  return Math.min(80, Math.max(8, estimate));
}
