import { prisma } from "@/lib/prisma";

export const DEFAULT_FORUMS = [
  {
    slug: "literary-fiction",
    name: "Literary Fiction",
    genre: "Literary",
    description: "Style, voice, and books that linger after the last page.",
  },
  {
    slug: "mystery-thriller",
    name: "Mystery & Thriller",
    genre: "Mystery",
    description: "Whodunits, suspense, and late-night page-turners.",
  },
  {
    slug: "sci-fi-fantasy",
    name: "Sci‑Fi & Fantasy",
    genre: "Speculative",
    description: "Worlds elsewhere — spaceships, spells, and strange futures.",
  },
  {
    slug: "romance",
    name: "Romance",
    genre: "Romance",
    description: "Meet-cutes, slow burns, and happily-ever-after debates.",
  },
  {
    slug: "nonfiction",
    name: "Nonfiction",
    genre: "Nonfiction",
    description: "Memoir, history, essays, and true stories worth sharing.",
  },
  {
    slug: "young-adult",
    name: "Young Adult",
    genre: "YA",
    description: "Coming-of-age reads and everything on the YA shelf.",
  },
  {
    slug: "recommendations",
    name: "Recommendations",
    genre: "General",
    description: "“What should I read next?” — the club’s open suggestion board.",
  },
  {
    slug: "general-chat",
    name: "General Chat",
    genre: "General",
    description: "Bookish talk that doesn’t fit neatly in a genre.",
  },
] as const;

export function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export async function ensureDefaultForums() {
  for (const forum of DEFAULT_FORUMS) {
    await prisma.forum.upsert({
      where: { slug: forum.slug },
      create: { ...forum },
      update: {},
    });
  }
}

export async function listForums() {
  await ensureDefaultForums();
  return prisma.forum.findMany({
    orderBy: [{ genre: "asc" }, { name: "asc" }],
    include: {
      _count: { select: { posts: true } },
      createdBy: { select: { name: true } },
    },
  });
}
