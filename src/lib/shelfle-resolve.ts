import type { BankAnswer, RarityTier, ShelflePromptDef } from "@/lib/shelfle-bank";
import {
  candidatesFor,
  keyForm,
  matchBankAnswer,
  normalizeAnswer,
  stripArticle,
} from "@/lib/shelfle-match";
import { searchBooksRich, type RichSearchDoc } from "@/lib/openlibrary";

export type ResolvedAnswer = {
  title: string;
  tier: RarityTier;
  source: "bank" | "autocorrect" | "openlibrary";
  autocorrected: boolean;
  typed?: string;
};

const COLORS = [
  "red",
  "blue",
  "green",
  "yellow",
  "black",
  "white",
  "purple",
  "orange",
  "pink",
  "grey",
  "gray",
  "gold",
  "golden",
  "silver",
  "scarlet",
  "crimson",
  "violet",
  "indigo",
  "brown",
  "azure",
  "ivory",
  "ebony",
  "amber",
  "coral",
  "maroon",
  "teal",
  "magenta",
  "cyan",
];

const ANIMALS = [
  "dog",
  "cat",
  "bird",
  "horse",
  "fox",
  "wolf",
  "bear",
  "tiger",
  "lion",
  "mouse",
  "rat",
  "rabbit",
  "hare",
  "whale",
  "shark",
  "fish",
  "bird",
  "eagle",
  "hawk",
  "owl",
  "crow",
  "raven",
  "snake",
  "serpent",
  "dragon",
  "pig",
  "boar",
  "cow",
  "bull",
  "sheep",
  "lamb",
  "goat",
  "deer",
  "stag",
  "moose",
  "elephant",
  "monkey",
  "ape",
  "spider",
  "bee",
  "butterfly",
  "moth",
  "frog",
  "toad",
  "turtle",
  "tortoise",
  "duck",
  "goose",
  "swan",
  "chicken",
  "hen",
  "rooster",
  "mockingbird",
  "sparrow",
  "finch",
  "nightingale",
  "dove",
  "pigeon",
  "falcon",
  "panther",
  "leopard",
  "cheetah",
  "jaguar",
  "cougar",
  "puma",
  "coyote",
  "jackal",
  "hyena",
  "zebra",
  "giraffe",
  "camel",
  "llama",
  "alpaca",
  "otter",
  "seal",
  "walrus",
  "penguin",
  "dolphin",
  "octopus",
  "squid",
  "crab",
  "lobster",
  "ant",
  "fly",
  "mosquito",
  "wasp",
  "hornet",
  "beetle",
  "worm",
  "snail",
  "slug",
  "bat",
  "mole",
  "badger",
  "weasel",
  "ferret",
  "mink",
  "sable",
  "ermine",
  "buffalo",
  "bison",
  "ox",
  "donkey",
  "mule",
  "pony",
  "foal",
  "colt",
  "mare",
  "stallion",
  "puppy",
  "kitten",
  "cub",
  "chick",
  "fawn",
];

const FOODS = [
  "chocolate",
  "cake",
  "pie",
  "bread",
  "butter",
  "cheese",
  "milk",
  "cream",
  "sugar",
  "honey",
  "salt",
  "pepper",
  "soup",
  "stew",
  "tea",
  "coffee",
  "wine",
  "beer",
  "whiskey",
  "whisky",
  "peach",
  "apple",
  "orange",
  "lemon",
  "berry",
  "grape",
  "cherry",
  "plum",
  "banana",
  "mango",
  "rice",
  "bean",
  "pea",
  "corn",
  "wheat",
  "oat",
  "egg",
  "meat",
  "beef",
  "pork",
  "chicken",
  "fish",
  "salmon",
  "tuna",
  "cookie",
  "biscuit",
  "candy",
  "caramel",
  "vanilla",
  "cinnamon",
  "ginger",
  "garlic",
  "onion",
  "tomato",
  "potato",
  "mushroom",
  "truffle",
  "olive",
  "fig",
  "date",
  "nut",
  "almond",
  "walnut",
  "hazelnut",
  "cocoa",
  "cider",
  "juice",
  "soda",
  "toast",
  "pancake",
  "waffle",
  "pudding",
  "custard",
  "jam",
  "jelly",
  "syrup",
  "sauce",
  "pasta",
  "noodle",
  "pizza",
  "burger",
  "sandwich",
  "salad",
  "fruit",
  "vegetable",
];

function titleHasWord(title: string, words: string[]): boolean {
  const n = ` ${normalizeAnswer(title)} `;
  return words.some((w) => n.includes(` ${w} `) || n.includes(` ${w}s `));
}

function subjectsBlob(doc: RichSearchDoc): string {
  const bits = [
    ...(doc.subject || []),
    ...(doc.place || []),
    ...(doc.person || []),
    ...(doc.language || []),
  ];
  return bits.join(" ").toLowerCase();
}

/** Prompt-fit checks for Open Library hits (Krillion-like open shelf). */
export function fitsPrompt(promptId: string, doc: RichSearchDoc): boolean {
  const title = doc.title || "";
  const blob = subjectsBlob(doc);
  const year = doc.first_publish_year;

  switch (promptId) {
    case "color-title":
      return titleHasWord(title, COLORS);
    case "animals":
      return titleHasWord(title, ANIMALS) || /\banimal/.test(blob);
    case "food-title":
      return titleHasWord(title, FOODS) || /cookery|food|gastronom/.test(blob);
    case "1920s":
      return typeof year === "number" && year >= 1920 && year <= 1929;
    case "paris":
      return (
        /\bparis\b/.test(blob) ||
        /\bparis\b/i.test(title) ||
        /\bfrance\b/.test(blob)
      );
    case "cities":
      return (
        /new york|manhattan|brooklyn|queens|bronx|harlem/.test(blob) ||
        /new york|manhattan|brooklyn/i.test(title)
      );
    case "islands":
      return /\bisland\b/.test(blob) || /\bisland\b/i.test(title);
    case "japanese":
      return (
        (doc.language || []).some((l) => l === "jpn" || l === "japanese") ||
        /japan|japanese/.test(blob)
      );
    case "translation-french":
      return (
        (doc.language || []).some((l) => l === "fre" || l === "french") ||
        /france|french literature|translated from french/.test(blob)
      );
    case "epistolary":
      return /letter|epistolary|correspondence|diary/.test(blob);
    case "diaries":
      return /diary|journal|memoir/.test(blob) || /diary|journal/i.test(title);
    case "manuscript":
      return /manuscript|codex|incunabul|illuminated|bible|gospel|psalter/.test(
        blob + " " + title.toLowerCase()
      );
    case "press":
      return /press|publisher|printing|typograph/.test(blob + " " + title.toLowerCase());
    case "banned":
      return /censorship|banned books|challenged book|obscenity/.test(blob);
    case "child-narrator":
      return /child narrator|coming of age|juvenile fiction|children's stories/.test(
        blob
      );
    case "siblings":
      return /sibling|brother|sister|family saga/.test(blob) ||
        /brother|sister|siblings/i.test(title);
    case "unreliable":
      return /unreliable narrator/.test(blob);
    case "opening-line":
    case "last-line":
    case "author-character":
    case "auction":
    case "error-edition":
    case "lost-found":
      // Keep these bank-leaning; OL only if strong title match already
      return true;
    default:
      return true;
  }
}

export function tierFromPopularity(doc: RichSearchDoc): RarityTier {
  const editions = doc.edition_count || 0;
  const ratings = doc.ratings_count || 0;
  const wants = doc.want_to_read_count || 0;
  const pop = editions * 3 + ratings + wants * 0.5;
  // Familiarity ladder — more known → more common (Dog-ear)
  if (pop >= 8000) return "common";
  if (pop >= 2500) return "uncommon";
  if (pop >= 800) return "rare";
  if (pop >= 200) return "epic";
  return "legendary";
}

function titleSimilarity(a: string, b: string): number {
  const ka = keyForm(a);
  const kb = keyForm(b);
  if (!ka || !kb) return 0;
  if (ka === kb) return 1;
  if (ka.includes(kb) || kb.includes(ka)) {
    return Math.min(ka.length, kb.length) / Math.max(ka.length, kb.length);
  }
  const ta = new Set(ka.split(" ").filter(Boolean));
  const tb = new Set(kb.split(" ").filter(Boolean));
  let hit = 0;
  for (const t of ta) if (tb.has(t)) hit += 1;
  return hit / Math.max(ta.size, tb.size);
}

/** Best bank near-miss for autocorrect (may be below full match threshold). */
export function nearestBankAnswer(
  def: ShelflePromptDef,
  raw: string
): { entry: BankAnswer; score: number } | null {
  const cleaned = normalizeAnswer(raw);
  const compact = stripArticle(cleaned);
  const key = keyForm(cleaned);
  if (key.length < 3 && compact.length < 3) return null;

  let best: { entry: BankAnswer; score: number } | null = null;

  for (const entry of def.answers) {
    for (const cand of candidatesFor(entry)) {
      const sim = titleSimilarity(cleaned, cand);
      const score = sim * 100;
      if (!best || score > best.score) best = { entry, score };
      // also compare key forms loosely
      const ck = keyForm(cand);
      if (key.length >= 4 && ck.length >= 4) {
        const d = Math.abs(key.length - ck.length);
        if (d <= 3 && (key.includes(ck.slice(0, 4)) || ck.includes(key.slice(0, 4)))) {
          const s = 55 + sim * 30;
          if (!best || s > best.score) best = { entry, score: s };
        }
      }
    }
  }

  return best;
}

function pickBestDoc(raw: string, docs: RichSearchDoc[]): RichSearchDoc | null {
  if (!docs.length) return null;
  const ranked = docs
    .map((d) => ({
      doc: d,
      sim: titleSimilarity(raw, d.title || ""),
    }))
    .filter((x) => x.sim >= 0.45)
    .sort(
      (a, b) =>
        b.sim - a.sim ||
        (b.doc.edition_count || 0) - (a.doc.edition_count || 0)
    );
  return ranked[0]?.doc || null;
}

/**
 * Resolve a player answer like Krillion: bank → autocorrect → open catalog.
 */
export async function resolveShelfleAnswer(
  def: ShelflePromptDef,
  raw: string
): Promise<ResolvedAnswer | null> {
  const typed = raw.trim();
  if (typed.length < 2) return null;

  // 1) Strong bank match
  const bankHit = matchBankAnswer(def, typed);
  if (bankHit) {
    return {
      title: bankHit.title,
      tier: bankHit.tier,
      source: "bank",
      autocorrected: false,
    };
  }

  // 2) Autocorrect to nearest bank title when close
  const near = nearestBankAnswer(def, typed);
  if (near && near.score >= 62) {
    return {
      title: near.entry.title,
      tier: near.entry.tier,
      source: "autocorrect",
      autocorrected: true,
      typed,
    };
  }

  // 3) Open Library — wide acceptance when the book fits the prompt
  try {
    const docs = await searchBooksRich(typed, 12);
    const fitted = docs.filter((d) => fitsPrompt(def.id, d));
    const pool = fitted.length ? fitted : docs;
    const best = pickBestDoc(typed, pool);
    if (best && fitsPrompt(def.id, best)) {
      const sim = titleSimilarity(typed, best.title || "");
      if (sim >= 0.5) {
        return {
          title: best.title,
          tier: tierFromPopularity(best),
          source: "openlibrary",
          autocorrected: normalizeAnswer(typed) !== normalizeAnswer(best.title),
          typed: normalizeAnswer(typed) !== normalizeAnswer(best.title) ? typed : undefined,
        };
      }
    }

    // If bank autocorrect was medium-close, still take it over a weak OL miss
    if (near && near.score >= 50) {
      return {
        title: near.entry.title,
        tier: near.entry.tier,
        source: "autocorrect",
        autocorrected: true,
        typed,
      };
    }
  } catch {
    if (near && near.score >= 55) {
      return {
        title: near.entry.title,
        tier: near.entry.tier,
        source: "autocorrect",
        autocorrected: true,
        typed,
      };
    }
  }

  return null;
}
