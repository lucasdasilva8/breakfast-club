/**
 * Seed popular “want to read” books into the catalog via Open Library search.
 *
 *   npm run seed:books
 *   npm run seed:books -- --clean   # remove prior bad Untitled/junk seeds first
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/** Curated titles people often put on a want-to-read shelf. */
const TITLE_QUERIES = [
  "Pride and Prejudice Jane Austen",
  "1984 George Orwell",
  "To Kill a Mockingbird Harper Lee",
  "The Great Gatsby F Scott Fitzgerald",
  "The Hobbit Tolkien",
  "Harry Potter and the Sorcerer's Stone Rowling",
  "The Hunger Games Suzanne Collins",
  "Dune Frank Herbert",
  "The Catcher in the Rye Salinger",
  "Jane Eyre Charlotte Bronte",
  "Little Women Louisa May Alcott",
  "Frankenstein Mary Shelley",
  "The Handmaid's Tale Margaret Atwood",
  "Beloved Toni Morrison",
  "Fahrenheit 451 Ray Bradbury",
  "Brave New World Huxley",
  "Animal Farm Orwell",
  "The Alchemist Paulo Coelho",
  "Circe Madeline Miller",
  "Educated Tara Westover",
  "Where the Crawdads Sing Delia Owens",
  "Project Hail Mary Andy Weir",
  "The Silent Patient Alex Michaelides",
  "Normal People Sally Rooney",
  "Tomorrow and Tomorrow and Tomorrow Gabrielle Zevin",
  "Mexican Gothic Silvia Moreno-Garcia",
  "The Night Circus Erin Morgenstern",
  "The Book Thief Markus Zusak",
  "Fourth Wing Rebecca Yarros",
  "Dracula Bram Stoker",
  "Wuthering Heights Emily Bronte",
  "Moby-Dick Herman Melville",
  "The Lord of the Rings Tolkien",
  "Klara and the Sun Kazuo Ishiguro",
  "The Midnight Library Matt Haig",
  "Atomic Habits James Clear",
  "Sapiens Yuval Noah Harari",
  "Pachinko Min Jin Lee",
  "The Seven Husbands of Evelyn Hugo Taylor Jenkins Reid",
  "A Court of Thorns and Roses Sarah J Maas",
];

type OlDoc = {
  key?: string;
  title?: string;
  author_name?: string[];
  cover_i?: number;
  subject?: string[];
  number_of_pages_median?: number;
};

function workIdFromKey(key: string) {
  return key.replace("/works/", "").replace(/^works\//, "");
}

function coverUrl(coverId?: number) {
  if (!coverId) return null;
  return `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`;
}

function estimateChapters(pages?: number) {
  if (!pages || pages < 1) return 20;
  return Math.min(80, Math.max(8, Math.round(pages / 12)));
}

function looksLikeRealBook(title: string, authors: string) {
  if (!title || title === "Untitled") return false;
  if (title.length < 2 || title.length > 120) return false;
  if (/pkg|vidwrkshop|parikmakher|frazeologii|machicha/i.test(title)) {
    return false;
  }
  if (!authors || authors === "Unknown author") return false;
  return true;
}

async function searchBestMatch(query: string) {
  const url = new URL("https://openlibrary.org/search.json");
  url.searchParams.set("q", query);
  url.searchParams.set("limit", "5");
  url.searchParams.set(
    "fields",
    "key,title,author_name,cover_i,subject,number_of_pages_median"
  );
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = (await res.json()) as { docs: OlDoc[] };
  const docs = data.docs.filter((d) => d.key?.includes("/works/") && d.title);
  for (const doc of docs) {
    const authors = (doc.author_name || []).join(", ");
    if (looksLikeRealBook(doc.title!, authors)) {
      return doc;
    }
  }
  return docs[0] || null;
}

async function ensureFromDoc(doc: OlDoc) {
  const workId = workIdFromKey(doc.key!);
  const existing = await prisma.book.findUnique({
    where: { openLibraryWorkId: workId },
  });
  if (existing) return { book: existing, created: false };

  const authors = (doc.author_name || ["Unknown author"]).join(", ");
  if (!looksLikeRealBook(doc.title || "", authors)) return null;

  const chapterCount = estimateChapters(doc.number_of_pages_median);
  const book = await prisma.book.create({
    data: {
      openLibraryWorkId: workId,
      title: doc.title!,
      authors,
      coverUrl: coverUrl(doc.cover_i),
      subjects: JSON.stringify((doc.subject || []).slice(0, 12)),
      chapterCount,
      chapters: {
        create: Array.from({ length: chapterCount }, (_, i) => ({
          index: i + 1,
          title: `Chapter ${i + 1}`,
        })),
      },
    },
  });
  return { book, created: true };
}

async function cleanJunk() {
  const junk = await prisma.book.findMany({
    where: {
      OR: [
        { title: "Untitled" },
        { authors: "Unknown author" },
        { title: { contains: "Pkg" } },
        { title: { contains: "vidwrkshop" } },
      ],
    },
  });
  for (const book of junk) {
    await prisma.book.delete({ where: { id: book.id } });
  }
  // Also drop obvious non-fiction curriculum/academic noise from bad IDs
  const all = await prisma.book.findMany();
  let removed = junk.length;
  for (const book of all) {
    if (!looksLikeRealBook(book.title, book.authors)) {
      await prisma.book.delete({ where: { id: book.id } });
      removed += 1;
    }
  }
  console.log(`Cleaned ${removed} junk catalog entries.`);
}

async function main() {
  const clean = process.argv.includes("--clean");
  if (clean) await cleanJunk();

  let created = 0;
  let skipped = 0;
  let failed = 0;

  for (const query of TITLE_QUERIES) {
    process.stdout.write(`“${query}”… `);
    try {
      const doc = await searchBestMatch(query);
      if (!doc) {
        console.log("no match");
        failed += 1;
      } else {
        const result = await ensureFromDoc(doc);
        if (!result) {
          console.log("rejected");
          failed += 1;
        } else if (result.created) {
          console.log(`added “${result.book.title}”`);
          created += 1;
        } else {
          console.log(`exists “${result.book.title}”`);
          skipped += 1;
        }
      }
    } catch (e) {
      console.log("error", e instanceof Error ? e.message : e);
      failed += 1;
    }
    await new Promise((r) => setTimeout(r, 280));
  }

  console.log(
    `\nDone. Added ${created}, already had ${skipped}, failed ${failed}. Total catalog: ${await prisma.book.count()}`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
