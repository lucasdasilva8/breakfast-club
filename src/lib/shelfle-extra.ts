import type { BankAnswer, ShelflePromptDef } from "@/lib/shelfle-bank";
import { MEGA_ANSWERS } from "@/lib/shelfle-mega";
import { keyForm, normalizeAnswer, stripArticle } from "@/lib/shelfle-match";

/** Extra accepted titles layered onto the core bank (more choices per prompt). */
export const EXTRA_ANSWERS: Record<string, BankAnswer[]> = {
  banned: [
    { title: "Brave New World", aliases: ["brave new world"], tier: "common" },
    { title: "The Hate U Give", aliases: ["hate u give"], tier: "uncommon" },
    { title: "Looking for Alaska", aliases: ["looking for alaska"], tier: "uncommon" },
    { title: "The Kite Runner", aliases: ["kite runner"], tier: "uncommon" },
    { title: "Slaughterhouse-Five", aliases: ["slaughterhouse five"], tier: "rare" },
    { title: "The Satanic Verses", aliases: ["satanic verses"], tier: "rare" },
    { title: "Are You There God? It's Me, Margaret", aliases: ["are you there god"], tier: "rare" },
    { title: "This Book Is Gay", aliases: ["this book is gay"], tier: "epic" },
    { title: "Lawn Boy", aliases: ["lawnboy"], tier: "epic" },
    { title: "Story of O", aliases: ["histoire d o", "story of o"], tier: "legendary" },
    { title: "Naked Lunch", aliases: ["naked lunch"], tier: "legendary" },
  ],
  paris: [
    { title: "The Red and the Black", aliases: ["red and the black"], tier: "common" },
    { title: "Phantom of the Opera", aliases: ["the phantom of the opera"], tier: "common" },
    { title: "Down and Out in Paris and London", aliases: ["down and out in paris"], tier: "uncommon" },
    { title: "The Belly of Paris", aliases: ["belly of paris", "le ventre de paris"], tier: "rare" },
    { title: "Paris Trout", tier: "rare" },
    { title: "The Invention of Morel", aliases: ["invention of morel"], tier: "epic" },
    { title: "Tropic of Cancer", aliases: ["tropic of cancer"], tier: "epic" },
    { title: "Quartet", aliases: ["quartet jean rhys"], tier: "legendary" },
    { title: "Nadja", aliases: ["nadja breton"], tier: "legendary" },
  ],
  "color-title": [
    { title: "The Woman in White", aliases: ["woman in white"], tier: "common" },
    { title: "Black Beauty", tier: "common" },
    { title: "The Golden Compass", aliases: ["golden compass", "northern lights pullman"], tier: "uncommon" },
    { title: "Where the Red Fern Grows", aliases: ["where the red fern grows"], tier: "uncommon" },
    { title: "The Black Cat", aliases: ["black cat poe"], tier: "rare" },
    { title: "House of Leaves", aliases: ["house of leaves"], tier: "rare" },
    { title: "The White Guard", aliases: ["white guard"], tier: "epic" },
    { title: "Green Henry", aliases: ["green henry", "der grune heinrich"], tier: "legendary" },
    { title: "The Brown Book", aliases: ["brown book wittgenstein"], tier: "legendary" },
  ],
  "1920s": [
    { title: "Winnie-the-Pooh", aliases: ["winnie the pooh"], tier: "common" },
    { title: "The Age of Innocence", aliases: ["age of innocence"], tier: "uncommon" },
    { title: "An American Tragedy", aliases: ["american tragedy"], tier: "rare" },
    { title: "Passing", aliases: ["passing nella larsen"], tier: "rare" },
    { title: "Gentlemen Prefer Blondes", aliases: ["gentlemen prefer blondes"], tier: "epic" },
    { title: "The Professor's House", aliases: ["professors house"], tier: "epic" },
    { title: "Plum Bun", aliases: ["plum bun"], tier: "legendary" },
    { title: "Death Comes for the Archbishop", aliases: ["death comes for the archbishop"], tier: "legendary" },
  ],
  japanese: [
    { title: "1Q84", aliases: ["iq84", "one q eighty four"], tier: "common" },
    { title: "Breasts and Eggs", aliases: ["breasts and eggs"], tier: "uncommon" },
    { title: "The Wind-Up Bird Chronicle", aliases: ["wind up bird chronicle", "wind-up bird"], tier: "uncommon" },
    { title: "Kitchen", aliases: ["kitchen yoshimoto"], tier: "rare" },
    { title: "Hard-Boiled Wonderland and the End of the World", aliases: ["hard boiled wonderland"], tier: "rare" },
    { title: "Some Prefer Nettles", aliases: ["some prefer nettles"], tier: "epic" },
    { title: "The Temple of the Golden Pavilion", aliases: ["temple of the golden pavilion"], tier: "epic" },
    { title: "Mask", aliases: ["confessions of a mask", "confessions of a mask mishima"], tier: "legendary" },
    { title: "The Sailor Who Fell from Grace with the Sea", aliases: ["sailor who fell from grace"], tier: "legendary" },
  ],
  "child-narrator": [
    { title: "Huckleberry Finn", aliases: ["adventures of huckleberry finn", "huck finn"], tier: "common" },
    { title: "Extremely Loud and Incredibly Close", aliases: ["extremely loud and incredibly close", "extremely loud"], tier: "uncommon" },
    { title: "The Boy in the Striped Pyjamas", aliases: ["boy in the striped pajamas", "boy in the striped pyjamas"], tier: "uncommon" },
    { title: "Life of Pi", aliases: ["life of pi"], tier: "rare" },
    { title: "Never Let Me Go", aliases: ["never let me go"], tier: "rare" },
    { title: "The Tin Drum", aliases: ["tin drum"], tier: "epic" },
    { title: "So Long, See You Tomorrow", aliases: ["so long see you tomorrow"], tier: "legendary" },
  ],
  "author-character": [
    { title: "The Canterbury Tales", aliases: ["canterbury tales"], tier: "common" },
    { title: "Slaughterhouse-Five", aliases: ["slaughterhouse five"], tier: "uncommon" },
    { title: "Moby-Dick", aliases: ["moby dick"], tier: "rare" },
    { title: "The Soft Machine", aliases: ["soft machine"], tier: "rare" },
    { title: "I, Robot", aliases: ["i robot asimov framing"], tier: "epic" },
    { title: "The Brief Wondrous Life of Oscar Wao", aliases: ["oscar wao"], tier: "epic" },
    { title: "Flaubert's Parrot", aliases: ["flauberts parrot"], tier: "legendary" },
  ],
  auction: [
    { title: "Action Comics #1", aliases: ["action comics 1"], tier: "common" },
    { title: "The Canterbury Tales (Caxton)", aliases: ["caxton canterbury"], tier: "rare" },
    { title: "Rothschild Prayer Book", aliases: ["rothschild prayerbook"], tier: "epic" },
    { title: "Codex Sassoon", aliases: ["sassoon codex"], tier: "legendary" },
  ],
  press: [
    { title: "Hogarth Press", aliases: ["hogarth"], tier: "uncommon" },
    { title: "Black Sparrow Press", aliases: ["black sparrow"], tier: "rare" },
    { title: "Arion Press", aliases: ["arion"], tier: "epic" },
    { title: "Grabhorn Press", aliases: ["grabhorn"], tier: "legendary" },
    { title: "Cranach Press", aliases: ["cranach"], tier: "legendary" },
  ],
  manuscript: [
    { title: "Domesday Book", aliases: ["domesday"], tier: "uncommon" },
    { title: "Codex Atlanticus", aliases: ["atlanticus"], tier: "rare" },
    { title: "Ellesmere Chaucer", aliases: ["ellesmere"], tier: "epic" },
    { title: "Vienna Dioscurides", aliases: ["dioscurides"], tier: "legendary" },
  ],
  "error-edition": [
    { title: "The Maltese Falcon", aliases: ["maltese falcon first"], tier: "rare" },
    { title: "The Waste Land", aliases: ["waste land first"], tier: "epic" },
    { title: "On the Road", aliases: ["on the road scroll", "on the road first"], tier: "legendary" },
  ],
  "lost-found": [
    { title: "The Gospel of Thomas", aliases: ["gospel of thomas"], tier: "rare" },
    { title: "Nag Hammadi library", aliases: ["nag hammadi"], tier: "epic" },
    { title: "The Percy Shelley notebooks", aliases: ["shelley notebooks"], tier: "legendary" },
  ],
  "opening-line": [
    { title: "Anna Karenina", aliases: ["anna karenina"], tier: "common" },
    { title: "Peter Pan", aliases: ["peter and wendy"], tier: "uncommon" },
    { title: "The Bell Jar", aliases: ["bell jar"], tier: "rare" },
    { title: "Gravity's Rainbow", aliases: ["gravitys rainbow"], tier: "epic" },
    { title: "Molloy", aliases: ["molloy beckett"], tier: "legendary" },
  ],
  "one-sitting": [
    { title: "The Strange Case of Dr Jekyll and Mr Hyde", aliases: ["jekyll and hyde", "dr jekyll and mr hyde"], tier: "common" },
    { title: "Chronicle of a Death Foretold", aliases: ["chronicle of a death foretold"], tier: "uncommon" },
    { title: "Wide Sargasso Sea", aliases: ["wide sargasso sea"], tier: "rare" },
    { title: "The Lover", aliases: ["the lover duras"], tier: "epic" },
    { title: "Concrete", aliases: ["concrete bernhard"], tier: "legendary" },
  ],
  unreliable: [
    { title: "American Psycho", aliases: ["american psycho"], tier: "common" },
    { title: "The Girl on the Train", aliases: ["girl on the train"], tier: "uncommon" },
    { title: "We Have Always Lived in the Castle", aliases: ["we have always lived in the castle"], tier: "rare" },
    { title: "The Turn of the Screw", aliases: ["turn of the screw"], tier: "epic" },
    { title: "The Unconsoled", aliases: ["unconsoled"], tier: "legendary" },
  ],
  epistolary: [
    { title: "Carrie", aliases: ["carrie king"], tier: "common" },
    { title: "The Guernsey Literary and Potato Peel Pie Society", aliases: ["guernsey literary", "potato peel pie", "potato peel pie society"], tier: "uncommon" },
    { title: "Possession", aliases: ["possession byatt"], tier: "rare" },
    { title: "The Documents in the Case", aliases: ["documents in the case"], tier: "epic" },
    { title: "Clarissa", aliases: ["clarissa richardson"], tier: "legendary" },
  ],
  "last-line": [
    { title: "The Grapes of Wrath", aliases: ["grapes of wrath"], tier: "uncommon" },
    { title: "Their Eyes Were Watching God", aliases: ["their eyes were watching god"], tier: "rare" },
    { title: "The Waves", aliases: ["the waves woolf"], tier: "epic" },
    { title: "Blood Meridian", aliases: ["blood meridian"], tier: "legendary" },
  ],
  cities: [
    { title: "The Goldfinch", aliases: ["goldfinch"], tier: "common" },
    { title: "Just Kids", aliases: ["just kids"], tier: "uncommon" },
    { title: "The Amazing Adventures of Kavalier & Clay", aliases: ["kavalier and clay"], tier: "rare" },
    { title: "Invisible Man", aliases: ["invisible man ellison"], tier: "epic" },
    { title: "Low Life", aliases: ["low life luc sante"], tier: "legendary" },
  ],
  "translation-french": [
    { title: "The Three Musketeers", aliases: ["three musketeers"], tier: "common" },
    { title: "Candide", tier: "uncommon" },
    { title: "The Plague", aliases: ["la peste", "the plague camus"], tier: "rare" },
    { title: "Les Fleurs du mal", aliases: ["flowers of evil", "les fleurs du mal"], tier: "epic" },
    { title: "Against Nature", aliases: ["a rebours", "against the grain huysmans"], tier: "legendary" },
  ],
};

/** Brand-new prompt shelves to widen the daily rotation. */
export const EXTRA_PROMPTS: ShelflePromptDef[] = [
  {
    id: "animals",
    text: "Name a novel with an animal in the title.",
    answers: [
      { title: "To Kill a Mockingbird", aliases: ["mockingbird"], tier: "common" },
      { title: "The Curious Incident of the Dog in the Night-Time", aliases: ["curious incident"], tier: "common" },
      { title: "Life of Pi", aliases: ["life of pi"], tier: "uncommon" },
      { title: "Watership Down", aliases: ["watership down"], tier: "uncommon" },
      { title: "Animal Farm", aliases: ["animal farm"], tier: "uncommon" },
      { title: "The Fox and the Hound", aliases: ["fox and the hound"], tier: "rare" },
      { title: "The White Tiger", aliases: ["white tiger"], tier: "rare" },
      { title: "Beast in View", aliases: ["beast in view"], tier: "epic" },
      { title: "The Horse's Mouth", aliases: ["horses mouth"], tier: "epic" },
      { title: "The Bird Artist", aliases: ["bird artist"], tier: "legendary" },
      { title: "Hawk Mountain", aliases: ["hawk mountain"], tier: "legendary" },
    ],
  },
  {
    id: "siblings",
    text: "Name a novel centered on siblings.",
    answers: [
      { title: "Little Women", aliases: ["little women"], tier: "common" },
      { title: "The Brothers Karamazov", aliases: ["brothers karamazov"], tier: "common" },
      { title: "We Have Always Lived in the Castle", aliases: ["we have always lived in the castle"], tier: "uncommon" },
      { title: "My Sister's Keeper", aliases: ["my sisters keeper"], tier: "uncommon" },
      { title: "The Virgin Suicides", aliases: ["virgin suicides"], tier: "rare" },
      { title: "The Corrections", aliases: ["the corrections"], tier: "rare" },
      { title: "Homegoing", aliases: ["homegoing gyasi"], tier: "epic" },
      { title: "The God of Small Things", aliases: ["god of small things"], tier: "epic" },
      { title: "Housekeeping", aliases: ["housekeeping robinson"], tier: "legendary" },
      { title: "The Clay Machine-Gun", aliases: ["clay machine gun", "buddha's little finger"], tier: "legendary" },
    ],
  },
  {
    id: "food-title",
    text: "Name a book with food or drink in the title.",
    answers: [
      { title: "Charlie and the Chocolate Factory", aliases: ["chocolate factory"], tier: "common" },
      { title: "The Grapes of Wrath", aliases: ["grapes of wrath"], tier: "common" },
      { title: "Like Water for Chocolate", aliases: ["like water for chocolate"], tier: "uncommon" },
      { title: "The Particular Sadness of Lemon Cake", aliases: ["particular sadness of lemon cake"], tier: "uncommon" },
      { title: "Oranges Are Not the Only Fruit", aliases: ["oranges are not the only fruit"], tier: "rare" },
      { title: "The Cider House Rules", aliases: ["cider house rules"], tier: "rare" },
      { title: "Butter", aliases: ["butter asako yumikawa", "butter yumikawa"], tier: "epic" },
      { title: "Chocolat", aliases: ["chocolat harris"], tier: "epic" },
      { title: "The Debt to Pleasure", aliases: ["debt to pleasure"], tier: "legendary" },
      { title: "The Physiology of Taste", aliases: ["physiology of taste", "brillat-savarin"], tier: "legendary" },
    ],
  },
  {
    id: "islands",
    text: "Name a novel set on an island.",
    answers: [
      { title: "Lord of the Flies", aliases: ["lord of the flies"], tier: "common" },
      { title: "Treasure Island", aliases: ["treasure island"], tier: "common" },
      { title: "The Island of Dr. Moreau", aliases: ["island of dr moreau", "island of doctor moreau"], tier: "uncommon" },
      { title: "Shutter Island", aliases: ["shutter island"], tier: "uncommon" },
      { title: "The Beach", aliases: ["the beach garland"], tier: "rare" },
      { title: "Annihilation", aliases: ["annihilation vandermeer"], tier: "rare" },
      { title: "Corelli's Mandolin", aliases: ["captain corellis mandolin", "corellis mandolin"], tier: "epic" },
      { title: "The Summer Book", aliases: ["summer book jansson"], tier: "epic" },
      { title: "Foe", aliases: ["foe coetzee"], tier: "legendary" },
      { title: "Pincher Martin", aliases: ["pincher martin"], tier: "legendary" },
    ],
  },
  {
    id: "diaries",
    text: "Name a famous diary or journal published as a book.",
    answers: [
      { title: "The Diary of Anne Frank", aliases: ["anne frank", "diary of a young girl"], tier: "common" },
      { title: "The Diary of Samuel Pepys", aliases: ["pepys diary", "samuel pepys"], tier: "uncommon" },
      { title: "A Writer's Diary", aliases: ["writers diary woolf"], tier: "rare" },
      { title: "The Journals of Lewis and Clark", aliases: ["lewis and clark journals"], tier: "rare" },
      { title: "The Goncourt Journals", aliases: ["goncourt"], tier: "epic" },
      { title: "The Diary of Vaslav Nijinsky", aliases: ["nijinsky diary"], tier: "legendary" },
      { title: "Revelations of Divine Love", aliases: ["julian of norwich"], tier: "legendary" },
    ],
  },
];

function enrichAnswer(entry: BankAnswer): BankAnswer {
  const aliases = new Set(entry.aliases || []);
  const title = entry.title;
  const n = normalizeAnswer(title);
  const stripped = stripArticle(n);
  const key = keyForm(title);
  if (stripped && stripped !== n) aliases.add(stripped);
  if (key && key.length >= 3) aliases.add(key);

  // First content chunk before colon / spaced-dash subtitle (not “Go-Between”)
  const primary = title.split(/:\s|\s[–—-]\s/)[0]?.trim();
  if (primary && primary.length >= 3 && primary !== title) {
    aliases.add(primary);
    aliases.add(stripArticle(normalizeAnswer(primary)));
  }

  return { ...entry, aliases: [...aliases].filter(Boolean) };
}

function dedupeAnswers(list: BankAnswer[]): BankAnswer[] {
  const map = new Map<string, BankAnswer>();
  for (const raw of list) {
    const entry = enrichAnswer(raw);
    const k = keyForm(entry.title) || normalizeAnswer(entry.title);
    if (!k) continue;
    const prev = map.get(k);
    if (!prev) {
      map.set(k, entry);
      continue;
    }
    // Keep rarer tier if conflict; merge aliases
    const tierRank: Record<string, number> = {
      common: 1,
      uncommon: 2,
      rare: 3,
      epic: 4,
      legendary: 5,
    };
    const keep =
      (tierRank[entry.tier] || 0) >= (tierRank[prev.tier] || 0) ? entry : prev;
    const other = keep === entry ? prev : entry;
    map.set(k, {
      ...keep,
      aliases: [
        ...new Set([...(keep.aliases || []), ...(other.aliases || []), other.title]),
      ],
    });
  }
  return [...map.values()];
}

export function mergePromptBank(base: ShelflePromptDef[]): ShelflePromptDef[] {
  const extras = [...EXTRA_PROMPTS];
  const byId = new Map<string, ShelflePromptDef>();

  for (const p of [...base, ...extras]) {
    const existing = byId.get(p.id);
    if (!existing) {
      byId.set(p.id, { ...p, answers: [...p.answers] });
    } else {
      existing.answers.push(...p.answers);
    }
  }

  for (const [id, more] of Object.entries(EXTRA_ANSWERS)) {
    const row = byId.get(id);
    if (row) row.answers.push(...more);
  }
  for (const [id, more] of Object.entries(MEGA_ANSWERS)) {
    const row = byId.get(id);
    if (row) row.answers.push(...more);
  }

  return [...byId.values()].map((p) => ({
    ...p,
    answers: dedupeAnswers(p.answers),
  }));
}
