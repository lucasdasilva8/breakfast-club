import type { BankAnswer, RarityTier, ShelflePromptDef } from "@/lib/shelfle-bank";
import {
  bibleMatchAllowed,
  isBareBibleAnswer,
} from "@/lib/shelfle-bible";
import {
  candidatesFor,
  keyForm,
  levenshtein,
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

function editScore(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 100;
  const dist = levenshtein(a, b);
  const maxLen = Math.max(a.length, b.length);
  if (!maxLen) return 0;
  // Allow ~25–40% character error depending on length
  const ratio = 1 - dist / maxLen;
  if (ratio < 0.55) return 0;
  return Math.round(ratio * 100);
}

/** Best bank near-miss for autocorrect (typos, missing letters, etc.). */
export function nearestBankAnswer(
  def: ShelflePromptDef,
  raw: string
): { entry: BankAnswer; score: number } | null {
  const cleaned = stripArticle(normalizeAnswer(raw));
  const key = keyForm(cleaned);
  const compact = cleaned.replace(/\s+/g, "");
  if (key.length < 3 && cleaned.length < 3) return null;

  let best: { entry: BankAnswer; score: number } | null = null;

  for (const entry of def.answers) {
    for (const cand of candidatesFor(entry)) {
      const ck = keyForm(cand);
      const scores = [
        editScore(cleaned, cand),
        editScore(key, ck),
        editScore(compact, cand.replace(/\s+/g, "")),
        titleSimilarity(cleaned, cand) * 100,
      ];

      // Prefix / starts-with boost (e.g. "catcher in the" → Catcher in the Rye)
      if (ck.length >= 5 && key.length >= 4) {
        if (ck.startsWith(key) || key.startsWith(ck.slice(0, Math.min(ck.length, key.length)))) {
          scores.push(70 + Math.min(key.length, 20));
        }
      }

      const score = Math.max(...scores);
      if (score > 0 && (!best || score > best.score)) {
        best = { entry, score };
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

function differsFromTitle(typed: string, title: string): boolean {
  return normalizeAnswer(typed) !== normalizeAnswer(title) &&
    stripArticle(normalizeAnswer(typed)) !== stripArticle(normalizeAnswer(title));
}

export type ResolveOptions = {
  /** When false, skip Open Library (play stays on locked bank only). Default true. */
  openLibrary?: boolean;
};

/**
 * Resolve a player answer: locked/curated bank → fuzzy → optional Open Library.
 */
export async function resolveShelfleAnswer(
  def: ShelflePromptDef,
  raw: string,
  opts?: ResolveOptions
): Promise<ResolvedAnswer | null> {
  const typed = raw.trim();
  if (typed.length < 2) return null;
  const allowOl = opts?.openLibrary !== false;
  const bareBible = isBareBibleAnswer(typed);

  const near = bareBible ? null : nearestBankAnswer(def, typed);

  // 1) Strong bank match (still flag autocorrect if spelling differed)
  const bankHit = matchBankAnswer(def, typed);
  if (bankHit && bibleMatchAllowed(typed, bankHit.title)) {
    const fixed = differsFromTitle(typed, bankHit.title);
    return {
      title: bankHit.title,
      tier: bankHit.tier,
      source: fixed ? "autocorrect" : "bank",
      autocorrected: fixed,
      typed: fixed ? typed : undefined,
    };
  }

  // Bare “bible” never autocorrects into Gutenberg / Holy Bible / etc.
  if (bareBible) return null;

  // 2) Autocorrect to nearest bank title (typos / near misses)
  // Score ~58+ ≈ one or two character errors on typical titles
  if (
    near &&
    near.score >= 58 &&
    bibleMatchAllowed(typed, near.entry.title)
  ) {
    return {
      title: near.entry.title,
      tier: near.entry.tier,
      source: "autocorrect",
      autocorrected: true,
      typed,
    };
  }

  if (!allowOl) {
    if (
      near &&
      near.score >= 48 &&
      bibleMatchAllowed(typed, near.entry.title)
    ) {
      return {
        title: near.entry.title,
        tier: near.entry.tier,
        source: "autocorrect",
        autocorrected: true,
        typed,
      };
    }
    return null;
  }

  // 3) Open Library — short timeout; only when bank miss
  try {
    const docs = await searchBooksRich(typed, 8);
    const fitted = docs.filter((d) => fitsPrompt(def.id, d));
    const pool = fitted.length ? fitted : docs;

    // Prefer edit-distance to OL titles (helps typos the token sim misses)
    let bestDoc: RichSearchDoc | null = null;
    let bestDocScore = 0;
    for (const d of pool) {
      const t = d.title || "";
      if (!bibleMatchAllowed(typed, t)) continue;
      const s = Math.max(
        editScore(normalizeAnswer(typed), normalizeAnswer(t)),
        editScore(keyForm(typed), keyForm(t)),
        titleSimilarity(typed, t) * 100
      );
      if (s > bestDocScore) {
        bestDocScore = s;
        bestDoc = d;
      }
    }

    if (
      bestDoc &&
      bestDocScore >= 55 &&
      fitsPrompt(def.id, bestDoc) &&
      bibleMatchAllowed(typed, bestDoc.title || "")
    ) {
      const fixed = differsFromTitle(typed, bestDoc.title);
      return {
        title: bestDoc.title,
        tier: tierFromPopularity(bestDoc),
        source: fixed ? "autocorrect" : "openlibrary",
        autocorrected: fixed,
        typed: fixed ? typed : undefined,
      };
    }

    const best = pickBestDoc(typed, pool);
    if (
      best &&
      fitsPrompt(def.id, best) &&
      bibleMatchAllowed(typed, best.title || "")
    ) {
      const sim = titleSimilarity(typed, best.title || "");
      if (sim >= 0.45) {
        const fixed = differsFromTitle(typed, best.title);
        return {
          title: best.title,
          tier: tierFromPopularity(best),
          source: fixed ? "autocorrect" : "openlibrary",
          autocorrected: fixed,
          typed: fixed ? typed : undefined,
        };
      }
    }

    // Medium bank near-miss as fallback
    if (
      near &&
      near.score >= 48 &&
      bibleMatchAllowed(typed, near.entry.title)
    ) {
      return {
        title: near.entry.title,
        tier: near.entry.tier,
        source: "autocorrect",
        autocorrected: true,
        typed,
      };
    }
  } catch {
    if (
      near &&
      near.score >= 50 &&
      bibleMatchAllowed(typed, near.entry.title)
    ) {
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
