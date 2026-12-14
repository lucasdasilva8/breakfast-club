/**
 * Bulk-fill the Breakfast Club catalog from Open Library subjects + title lists.
 *
 *   npm run seed:catalog
 *   npm run seed:catalog -- --target=600
 *   npm run seed:catalog -- --target=400 --clean
 *
 * Safe to re-run (skips existing work IDs). Prefer covers + real authors.
 * Do not wire into Render start — this can take several minutes.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/** Open Library subject keys → roughly map to club browse genres. */
const SUBJECT_QUERIES: { subject: string; label: string }[] = [
  { subject: "fantasy", label: "Fantasy" },
  { subject: "science_fiction", label: "Sci-Fi" },
  { subject: "romance", label: "Romance" },
  { subject: "mystery", label: "Mystery" },
  { subject: "thriller", label: "Thriller" },
  { subject: "horror", label: "Horror" },
  { subject: "historical_fiction", label: "Historical Fiction" },
  { subject: "literary_fiction", label: "Literary Fiction" },
  { subject: "young_adult_fiction", label: "YA" },
  { subject: "classics", label: "Classics" },
  { subject: "adventure", label: "Adventure" },
  { subject: "humor", label: "Comedy" },
  { subject: "biography", label: "Memoir" },
  { subject: "memoirs", label: "Memoir" },
  { subject: "contemporary_fiction", label: "Literary Fiction" },
  { subject: "dystopias", label: "Sci-Fi" },
  { subject: "magical_realism", label: "Fantasy" },
  { subject: "crime_fiction", label: "Mystery" },
  { subject: "gothic_fiction", label: "Horror" },
  { subject: "love_stories", label: "Romance" },
];

/** Extra well-known titles to guarantee shelf staples. */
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
  "The Name of the Wind Patrick Rothfuss",
  "The Priory of the Orange Tree Samantha Shannon",
  "The Poppy War R F Kuang",
  "Babel R F Kuang",
  "Lessons in Chemistry Bonnie Garmus",
  "Demon Copperhead Barbara Kingsolver",
  "Hamnet Maggie O'Farrell",
  "The Song of Achilles Madeline Miller",
  "Red White and Royal Blue Casey McQuiston",
  "The House in the Cerulean Sea TJ Klune",
  "Remarkably Bright Creatures Shelby Van Pelt",
  "Yellowface R F Kuang",
  "Iron Flame Rebecca Yarros",
  "The Women Kristin Hannah",
  "Happy Place Emily Henry",
  "Book Lovers Emily Henry",
  "Beach Read Emily Henry",
  "Verity Colleen Hoover",
  "It Ends with Us Colleen Hoover",
  "The Maid Nita Prose",
  "Less is Lost Andrew Sean Greer",
  "Cloud Cuckoo Land Anthony Doerr",
  "All the Light We Cannot See Anthony Doerr",
  "The Martian Andy Weir",
  "Ready Player One Ernest Cline",
  "Neuromancer William Gibson",
  "Foundation Isaac Asimov",
  "The Left Hand of Darkness Ursula K Le Guin",
  "Kindred Octavia Butler",
  "Parable of the Sower Octavia Butler",
  "The Road Cormac McCarthy",
  "Never Let Me Go Kazuo Ishiguro",
  "Station Eleven Emily St John Mandel",
  "The Three-Body Problem Cixin Liu",
  "Ancillary Justice Ann Leckie",
  "The Fifth Season N K Jemisin",
  "Mistborn Brandon Sanderson",
  "The Way of Kings Brandon Sanderson",
  "Good Omens Neil Gaiman",
  "American Gods Neil Gaiman",
  "The Ocean at the End of the Lane Neil Gaiman",
  "Jonathan Strange and Mr Norrell Susanna Clarke",
  "Piranesi Susanna Clarke",
  "The Secret History Donna Tartt",
  "Gone Girl Gillian Flynn",
  "The Girl with the Dragon Tattoo Stieg Larsson",
  "And Then There Were None Agatha Christie",
  "Murder on the Orient Express Agatha Christie",
  "The Da Vinci Code Dan Brown",
  "The Shining Stephen King",
  "Carrie Stephen King",
  "Rebecca Daphne du Maurier",
  "The Picture of Dorian Gray Oscar Wilde",
  "Crime and Punishment Dostoyevsky",
  "Anna Karenina Tolstoy",
  "One Hundred Years of Solitude Garcia Marquez",
  "The Kite Runner Khaled Hosseini",
  "Life of Pi Yann Martel",
  "The Curious Incident of the Dog in the Night-Time Mark Haddon",
  "The Fault in Our Stars John Green",
  "Six of Crows Leigh Bardugo",
  "Shadow and Bone Leigh Bardugo",
  "Throne of Glass Sarah J Maas",
  "Crescent City Sarah J Maas",
  "The Cruel Prince Holly Black",
  "Percy Jackson and the Olympians Rick Riordan",
  "The Lightning Thief Rick Riordan",
  "Eleanor Oliphant Is Completely Fine Gail Honeyman",
  "Anxious People Fredrik Backman",
  "A Man Called Ove Fredrik Backman",
  "The Thursday Murder Club Richard Osman",
  "Daisy Jones and The Six Taylor Jenkins Reid",
  "Malibu Rising Taylor Jenkins Reid",
  "I'm Glad My Mom Died Jennette McCurdy",
  "Crying in H Mart Michelle Zauner",
  "Braiding Sweetgrass Robin Wall Kimmerer",
  "The Body Keeps the Score Bessel van der Kolk",
  "Thinking Fast and Slow Daniel Kahneman",
  "Born a Crime Trevor Noah",
  "Becoming Michelle Obama",
  "When Breath Becomes Air Paul Kalanithi",
];

type OlDoc = {
  key?: string;
  title?: string;
  author_name?: string[];
  cover_i?: number;
  subject?: string[];
  number_of_pages_median?: number;
  first_publish_year?: number;
  edition_count?: number;
  language?: string[];
};

function parseArgs() {
  const argv = process.argv.slice(2);
  const targetArg = argv.find((a) => a.startsWith("--target="));
  const target = targetArg ? Number(targetArg.split("=")[1]) : 500;
  return {
    clean: argv.includes("--clean"),
    target: Number.isFinite(target) && target > 0 ? Math.floor(target) : 500,
  };
}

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
  if (title.length < 2 || title.length > 140) return false;
  if (
    /pkg|vidwrkshop|parikmakher|frazeologii|machicha|workbook|study guide|sparknotes|cliffnotes|test prep|exam|isbn/i.test(
      title
    )
  ) {
    return false;
  }
  if (!authors || authors === "Unknown author") return false;
  if (authors.length > 160) return false;
  return true;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchJson<T>(url: URL): Promise<T | null> {
  const res = await fetch(url);
  if (!res.ok) return null;
  return (await res.json()) as T;
}

async function searchByQuery(query: string, limit = 8) {
  const url = new URL("https://openlibrary.org/search.json");
  url.searchParams.set("q", query);
  url.searchParams.set("limit", String(limit));
  url.searchParams.set(
    "fields",
    "key,title,author_name,cover_i,subject,number_of_pages_median,first_publish_year,edition_count,language"
  );
  const data = await fetchJson<{ docs: OlDoc[] }>(url);
  return (data?.docs || []).filter((d) => d.key?.includes("/works/") && d.title);
}

async function searchBySubject(subject: string, limit = 40, offset = 0) {
  const url = new URL("https://openlibrary.org/search.json");
  url.searchParams.set("subject", subject.replace(/_/g, " "));
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("offset", String(offset));
  url.searchParams.set("sort", "editions");
  url.searchParams.set(
    "fields",
    "key,title,author_name,cover_i,subject,number_of_pages_median,first_publish_year,edition_count,language"
  );
  const data = await fetchJson<{ docs: OlDoc[] }>(url);
  return (data?.docs || []).filter((d) => d.key?.includes("/works/") && d.title);
}

function rankDoc(doc: OlDoc) {
  let score = 0;
  if (doc.cover_i) score += 40;
  if ((doc.author_name || []).length) score += 20;
  if ((doc.edition_count || 0) > 5) score += 15;
  if ((doc.edition_count || 0) > 20) score += 10;
  if (doc.number_of_pages_median && doc.number_of_pages_median > 80) score += 8;
  if (doc.language?.includes("eng")) score += 10;
  const year = doc.first_publish_year || 0;
  if (year >= 1800 && year <= 2030) score += 5;
  return score;
}

async function ensureFromDoc(doc: OlDoc) {
  const workId = workIdFromKey(doc.key!);
  const existing = await prisma.book.findUnique({
    where: { openLibraryWorkId: workId },
  });
  if (existing) return { book: existing, created: false };

  const authors = (doc.author_name || ["Unknown author"]).join(", ");
  if (!looksLikeRealBook(doc.title || "", authors)) return null;
  if (!doc.cover_i) return null;

  const chapterCount = estimateChapters(doc.number_of_pages_median);
  const book = await prisma.book.create({
    data: {
      openLibraryWorkId: workId,
      title: doc.title!,
      authors,
      coverUrl: coverUrl(doc.cover_i),
      subjects: JSON.stringify((doc.subject || []).slice(0, 16)),
      publishedYear: doc.first_publish_year || null,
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
  const all = await prisma.book.findMany({
    select: { id: true, title: true, authors: true },
  });
  let removed = junk.length;
  for (const book of all) {
    if (!looksLikeRealBook(book.title, book.authors)) {
      await prisma.book.delete({ where: { id: book.id } });
      removed += 1;
    }
  }
  console.log(`Cleaned ${removed} junk catalog entries.`);
}

async function ingestDocs(
  docs: OlDoc[],
  stats: { created: number; skipped: number; failed: number },
  target: number
) {
  const ranked = [...docs].sort((a, b) => rankDoc(b) - rankDoc(a));
  for (const doc of ranked) {
    const total = await prisma.book.count();
    if (total >= target) return true;
    try {
      const result = await ensureFromDoc(doc);
      if (!result) {
        stats.failed += 1;
      } else if (result.created) {
        stats.created += 1;
        console.log(`  + ${result.book.title}`);
      } else {
        stats.skipped += 1;
      }
    } catch (e) {
      stats.failed += 1;
      console.log(
        `  ! error ${e instanceof Error ? e.message : String(e)}`
      );
    }
  }
  return false;
}

async function main() {
  const { clean, target } = parseArgs();
  if (clean) await cleanJunk();

  const startCount = await prisma.book.count();
  console.log(`Catalog has ${startCount} books. Target: ${target}.`);
  if (startCount >= target) {
    console.log("Already at or above target — nothing to do.");
    return;
  }

  const stats = { created: 0, skipped: 0, failed: 0 };

  console.log("\n— Curated title staples —");
  for (const query of TITLE_QUERIES) {
    if ((await prisma.book.count()) >= target) break;
    process.stdout.write(`“${query.slice(0, 48)}”… `);
    try {
      const docs = await searchByQuery(query, 5);
      const best = docs.find((d) =>
        looksLikeRealBook(d.title || "", (d.author_name || []).join(", "))
      );
      if (!best) {
        console.log("no match");
        stats.failed += 1;
      } else {
        const result = await ensureFromDoc(best);
        if (!result) {
          console.log("rejected");
          stats.failed += 1;
        } else if (result.created) {
          console.log(`added “${result.book.title}”`);
          stats.created += 1;
        } else {
          console.log(`exists`);
          stats.skipped += 1;
        }
      }
    } catch (e) {
      console.log("error", e instanceof Error ? e.message : e);
      stats.failed += 1;
    }
    await sleep(220);
  }

  console.log("\n— Subject shelves —");
  const perSubject = Math.max(
    25,
    Math.ceil((target - startCount) / SUBJECT_QUERIES.length) + 10
  );

  for (const { subject, label } of SUBJECT_QUERIES) {
    if ((await prisma.book.count()) >= target) break;
    console.log(`\n[${label}] subject=${subject} (up to ${perSubject})`);
    for (const offset of [0, 40, 80]) {
      if ((await prisma.book.count()) >= target) break;
      try {
        const docs = await searchBySubject(subject, 40, offset);
        const done = await ingestDocs(docs, stats, target);
        if (done) break;
      } catch (e) {
        console.log(`  subject fetch failed:`, e instanceof Error ? e.message : e);
        stats.failed += 1;
      }
      await sleep(320);
    }
  }

  const total = await prisma.book.count();
  console.log(
    `\nDone. Added ${stats.created}, already had ${stats.skipped}, skipped/failed ${stats.failed}. Catalog now: ${total} (target ${target}).`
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
