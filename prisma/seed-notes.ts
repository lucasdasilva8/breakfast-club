/**
 * Seed starter margin notes on Chapters 1–3 of widely read books.
 *
 *   npm run seed:notes
 *
 * Idempotent: skips chapters that already have comments.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const READERS = [
  { email: "seed.maya@breakfast.club", name: "Maya" },
  { email: "seed.jordan@breakfast.club", name: "Jordan" },
  { email: "seed.sam@breakfast.club", name: "Sam" },
  { email: "seed.alex@breakfast.club", name: "Alex" },
  { email: "seed.rio@breakfast.club", name: "Rio" },
] as const;

/** Prefer these titles — match loosely against the local catalog. */
const STARTER_TITLES = [
  "Pride and Prejudice",
  "1984",
  "The Hobbit",
  "Dune",
  "Circe",
  "The Hunger Games",
  "The Great Gatsby",
  "The Handmaid's Tale",
  "Project Hail Mary",
  "Little Women",
];

type NotePlan = {
  chapter: 1 | 2 | 3;
  body: string;
  author: (typeof READERS)[number]["name"];
  reply?: { body: string; author: (typeof READERS)[number]["name"] };
};

const NOTES_BY_TITLE: Record<string, NotePlan[]> = {
  "Pride and Prejudice": [
    {
      chapter: 1,
      author: "Maya",
      body: "Favorite line: that opening sentence still lands like a wink. Instantly sets the whole room’s temperature.",
      reply: {
        author: "Jordan",
        body: "Same — I can hear Mrs. Bennet already. Spoiler-safe take: this chapter is pure social weather report.",
      },
    },
    {
      chapter: 1,
      author: "Sam",
      body: "Wait, what? Mr. Bingley arrives and the whole neighborhood reorganizes overnight. The economy of gossip is unreal.",
    },
    {
      chapter: 2,
      author: "Alex",
      body: "Theory: Darcy’s silence is doing more work than anyone’s dialogue so far. Curious how long Austen keeps that tension coiled.",
    },
    {
      chapter: 3,
      author: "Rio",
      body: "Felt this — the assembly scene is so noisy I forgot I was alone with a book. Anyone else reading slower just to stay in the room?",
      reply: {
        author: "Maya",
        body: "Yes. I’m marking ‘middle of chapter’ vibes even without page numbers — the dance floor shift is the hinge.",
      },
    },
  ],
  "1984": [
    {
      chapter: 1,
      author: "Jordan",
      body: "The clocks striking thirteen made me put the book down for a second. Cold open that tells you the rules are already broken.",
    },
    {
      chapter: 1,
      author: "Alex",
      body: "Spoiler-safe take: the diary impulse feels dangerous and ordinary at once. That’s the scare for me.",
      reply: {
        author: "Sam",
        body: "Ordinary is the right word. The dread is in the paperwork of living.",
      },
    },
    {
      chapter: 2,
      author: "Maya",
      body: "Theory: the private corner isn’t private at all — it’s a stage the Party hasn’t finished lighting.",
    },
    {
      chapter: 3,
      author: "Rio",
      body: "Favorite line so far is less a sentence and more the feeling of being watched while you remember. Heavy chapter.",
    },
  ],
  "The Hobbit": [
    {
      chapter: 1,
      author: "Sam",
      body: "Unexpected party energy is unmatched. Bilbo’s polite panic is so relatable I laughed out loud on the train.",
    },
    {
      chapter: 2,
      author: "Rio",
      body: "Wait, what? Trolls arguing about cooking methods while the dwarves are in bags — dark comedy with muddy boots.",
      reply: {
        author: "Jordan",
        body: "Tolkien knows exactly when to let the joke run a beat too long. It works.",
      },
    },
    {
      chapter: 3,
      author: "Maya",
      body: "Rivendell feels like the first deep breath. Still early, but the road already changed Bilbo’s posture.",
    },
  ],
  Dune: [
    {
      chapter: 1,
      author: "Alex",
      body: "The gom jabbar scene is a whole thesis on fear. Spoiler-safe: I’m reading this one chapter at a time on purpose.",
    },
    {
      chapter: 2,
      author: "Jordan",
      body: "Theory: every ‘gift’ on Arrakis comes with a ledger. Even the small courtesies feel like contracts.",
      reply: {
        author: "Sam",
        body: "Yes — I’m tagging Beginning of chapter for the politics, End for the desert mood.",
      },
    },
    {
      chapter: 3,
      author: "Maya",
      body: "Felt this: Paul keeps getting larger in the room without raising his voice. Unsettling in a quiet way.",
    },
  ],
  Circe: [
    {
      chapter: 1,
      author: "Rio",
      body: "Her voice is so clear already. Immortality as loneliness lands hard before any transformation talk.",
    },
    {
      chapter: 2,
      author: "Maya",
      body: "Favorite line energy in the family scenes — divine cruelty delivered like household chore lists.",
      reply: {
        author: "Alex",
        body: "Exactly. The myth feels domestic, which somehow makes it sharper.",
      },
    },
    {
      chapter: 3,
      author: "Jordan",
      body: "Spoiler-safe take: exile might be the first kindness anyone offers her. Still turning that over.",
    },
  ],
  "The Hunger Games": [
    {
      chapter: 1,
      author: "Sam",
      body: "The reaping dread is in the ordinary morning details. Katniss packing berries while the world waits to break.",
    },
    {
      chapter: 2,
      author: "Alex",
      body: "Wait, what? Prim’s name hitting the air still knocks the wind out of me on a reread.",
      reply: {
        author: "Rio",
        body: "Same. I had to pause before the next page. Spoiler-kind reminder to folks: stay in this chapter’s weather.",
      },
    },
    {
      chapter: 3,
      author: "Maya",
      body: "Theory: Peeta’s bread memory is doing quiet structural work already — soft against all the steel.",
    },
  ],
  "The Great Gatsby": [
    {
      chapter: 1,
      author: "Jordan",
      body: "Nick’s ‘reserving judgments’ promise feels like a dare. I’m watching how long he keeps it.",
    },
    {
      chapter: 2,
      author: "Sam",
      body: "The valley of ashes is a whole mood board. Felt this in my bones — wealth’s shadow town.",
    },
    {
      chapter: 3,
      author: "Rio",
      body: "Party chapter: everyone talking, nobody listening. Spoiler-safe take: Gatsby is an atmosphere before he’s a person.",
      reply: {
        author: "Maya",
        body: "Yes — I’m reading for the music and the rumor first.",
      },
    },
  ],
  "The Handmaid's Tale": [
    {
      chapter: 1,
      author: "Alex",
      body: "The gymnasium memory as opening — soft past tense against hard present. Already chilling.",
    },
    {
      chapter: 2,
      author: "Maya",
      body: "Spoiler-safe take: the household rules are a language. Learning it feels like holding your breath.",
      reply: {
        author: "Jordan",
        body: "That ‘holding your breath’ is exactly how this chapter reads aloud in my head.",
      },
    },
    {
      chapter: 3,
      author: "Rio",
      body: "Favorite line isn’t a flourish — it’s the flat description of red. Color as uniform, color as warning.",
    },
  ],
  "Project Hail Mary": [
    {
      chapter: 1,
      author: "Sam",
      body: "Amnesia + spaceship is a mean combo. I’m hooked by the problem-solving voice alone.",
    },
    {
      chapter: 2,
      author: "Jordan",
      body: "Theory: every recovery of memory is also a loss of innocence about why he’s there.",
      reply: {
        author: "Alex",
        body: "Agreed. The science jokes make the loneliness louder somehow.",
      },
    },
    {
      chapter: 3,
      author: "Maya",
      body: "Felt this — competence as comfort. When he names a problem, the fear shrinks one notch.",
    },
  ],
  "Little Women": [
    {
      chapter: 1,
      author: "Rio",
      body: "Christmas-without-presents still teaches more about character than most first chapters. Soft and sharp together.",
    },
    {
      chapter: 2,
      author: "Maya",
      body: "Favorite line: the sisters performing for each other. Home as theater, love as rehearsal.",
      reply: {
        author: "Sam",
        body: "Yes — and Marmee’s quiet gravity already holds the stage.",
      },
    },
    {
      chapter: 3,
      author: "Jordan",
      body: "Spoiler-safe take: Jo’s restlessness is the engine. You can feel the book arguing with itself about ambition.",
    },
  ],
};

async function ensureReaders() {
  const passwordHash = await bcrypt.hash("seed-only-not-for-login", 12);
  const users = [];
  for (const reader of READERS) {
    const user = await prisma.user.upsert({
      where: { email: reader.email },
      update: { name: reader.name },
      create: {
        email: reader.email,
        name: reader.name,
        passwordHash,
      },
    });
    users.push(user);
  }
  return new Map(users.map((u) => [u.name!, u]));
}

async function findStarterBooks() {
  const books = [];
  for (const title of STARTER_TITLES) {
    const book = await prisma.book.findFirst({
      where: {
        title: { contains: title },
        coverUrl: { not: null },
      },
      include: { chapters: { orderBy: { index: "asc" } } },
    });
    if (book) books.push(book);
  }
  return books;
}

async function main() {
  const byName = await ensureReaders();
  const books = await findStarterBooks();

  if (!books.length) {
    console.log(
      "No starter books in catalog yet. Run `npm run seed:books` first, then retry."
    );
    return;
  }

  let created = 0;
  let skipped = 0;

  for (const book of books) {
    const plans =
      NOTES_BY_TITLE[book.title] ||
      Object.entries(NOTES_BY_TITLE).find(([key]) =>
        book.title.toLowerCase().includes(key.toLowerCase())
      )?.[1];

    if (!plans?.length) {
      console.log(`No note plan for “${book.title}” — skipping.`);
      continue;
    }

    console.log(`Seeding notes for “${book.title}”…`);

    for (const plan of plans) {
      const chapter = book.chapters.find((c) => c.index === plan.chapter);
      if (!chapter) continue;

      const existing = await prisma.comment.count({
        where: { chapterId: chapter.id },
      });
      if (existing > 0) {
        skipped += 1;
        continue;
      }

      const author = byName.get(plan.author);
      if (!author) continue;

      const hoursAgo = 6 + created * 3;
      const parent = await prisma.comment.create({
        data: {
          body: plan.body,
          chapterId: chapter.id,
          userId: author.id,
          createdAt: new Date(Date.now() - hoursAgo * 60 * 60 * 1000),
        },
      });
      created += 1;

      if (plan.reply) {
        const replyAuthor = byName.get(plan.reply.author);
        if (replyAuthor) {
          await prisma.comment.create({
            data: {
              body: plan.reply.body,
              chapterId: chapter.id,
              userId: replyAuthor.id,
              parentId: parent.id,
              createdAt: new Date(Date.now() - (hoursAgo - 1) * 60 * 60 * 1000),
            },
          });
          created += 1;
        }
      }
    }
  }

  console.log(
    `\nDone. Created ${created} notes, skipped ${skipped} chapters that already had conversation.`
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
