/** Parse Goodreads / StoryGraph style CSV shelf exports. */

export type ImportedShelf = "WANT_TO_READ" | "READING" | "FINISHED" | "DNF";

export type ImportedRow = {
  title: string;
  authors: string;
  shelf: ImportedShelf;
  isbn?: string;
};

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === "," && !inQuotes) {
      cells.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  cells.push(cur);
  return cells.map((c) => c.trim());
}

function normalizeHeader(h: string) {
  return h.replace(/^\uFEFF/, "").trim().toLowerCase();
}

function mapShelf(raw: string): ImportedShelf | null {
  const v = raw.trim().toLowerCase();
  if (!v) return null;
  if (
    v === "to-read" ||
    v === "to read" ||
    v === "want to read" ||
    v === "tbr" ||
    v.includes("want")
  ) {
    return "WANT_TO_READ";
  }
  if (
    v === "currently-reading" ||
    v === "currently reading" ||
    v === "reading" ||
    v.includes("current")
  ) {
    return "READING";
  }
  // Before "finish" so StoryGraph's "did-not-finish" isn't counted as read
  if (v === "dnf" || /did[\s-]not[\s-]finish/.test(v)) {
    return "DNF";
  }
  if (v === "read" || v === "finished" || v.includes("finish")) {
    return "FINISHED";
  }
  return null;
}

export function parseShelfCsv(text: string): ImportedRow[] {
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length);
  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map(normalizeHeader);
  const titleIdx = headers.findIndex((h) => h === "title" || h === "book title");
  const authorIdx = headers.findIndex(
    (h) => h === "author" || h === "authors" || h === "author l-f"
  );
  const shelfIdx = headers.findIndex(
    (h) =>
      h === "exclusive shelf" ||
      h === "bookshelf" ||
      h === "shelves" ||
      h === "status" ||
      h === "read status"
  );
  const isbnIdx = headers.findIndex(
    (h) => h === "isbn" || h === "isbn13" || h === "isbn 13"
  );

  if (titleIdx < 0) return [];

  const rows: ImportedRow[] = [];
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line);
    const title = (cells[titleIdx] || "").trim();
    if (!title) continue;
    const authors = (authorIdx >= 0 ? cells[authorIdx] : "") || "Unknown author";
    const shelfRaw = shelfIdx >= 0 ? cells[shelfIdx] || "" : "to-read";
    const shelf = mapShelf(shelfRaw) || "WANT_TO_READ";
    const isbn = isbnIdx >= 0 ? cells[isbnIdx]?.replace(/[="]/g, "") : undefined;
    rows.push({
      title,
      authors: authors.trim(),
      shelf,
      isbn: isbn || undefined,
    });
  }
  return rows;
}
