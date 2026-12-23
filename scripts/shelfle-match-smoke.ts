import { SHELFLE_PROMPTS, type ShelflePromptDef } from "../src/lib/shelfle-bank";
import { isShortOfTitle } from "../src/lib/shelfle-coverage";
import { mergePromptBank } from "../src/lib/shelfle-extra";
import { resolveShelfleAnswer } from "../src/lib/shelfle-resolve";

const bank = mergePromptBank(SHELFLE_PROMPTS);
const byId: Record<string, ShelflePromptDef> = Object.fromEntries(
  bank.map((p) => [p.id, p])
);

byId["partials"] = {
  id: "partials",
  text: "partial title checks",
  answers: [
    { title: "The Catcher in the Rye", aliases: ["catcher"], tier: "common" },
    { title: "One Hundred Years of Solitude", tier: "common" },
    { title: "The Absolutely True Diary of a Part-Time Indian", aliases: ["part time indian"], tier: "rare" },
    { title: "I Know Why the Caged Bird Sings", aliases: ["caged bird"], tier: "epic" },
    { title: "The Curious Incident of the Dog in the Night-Time", aliases: ["curious incident"], tier: "uncommon" },
    { title: "Jane Eyre", tier: "common" },
    { title: "The Great Gatsby", tier: "common" },
    { title: "War and Peace", tier: "common" },
  ],
};

/** prompt id, typed answer, should it be accepted */
const cases: [string, string, boolean][] = [
  ["banned", "to kill a mockingbird", true],
  ["banned", "Mockingbird", true],
  ["banned", "handmaids tale", true],
  ["banned", "The Handmaid's Tale", true],
  ["banned", "farenheit 451", true],
  ["banned", "harry potter and the chamber of secrets", true],
  ["paris", "les mis", true],
  ["paris", "Les Misérables", true],
  ["color-title", "the color purple", true],
  ["color-title", "50 shades of grey", true],
  ["japanese", "1q84", true],
  ["japanese", "norwegian wood", true],
  ["opening-line", "call me ishmael", true],
  ["opening-line", "pride and prejudice", true],
  ["unreliable", "gone girl", true],
  ["banned", "completely made up novel xyz", false],
  ["unreliable", "catcher", false],
  ["cities", "catcher", false],
  ["banned", "catcher in the rye", true],
  ["banned", "caged bird", true],

  ["partials", "catcher", false],
  ["partials", "catcher in the", false],
  ["partials", "cacher in the rye", true],
  ["partials", "one", false],
  ["partials", "hundred years of solitude", true],
  ["partials", "absolutely", false],
  ["partials", "absolutely true diary", true],
  ["partials", "part time indian", true],
  ["partials", "know", false],
  ["partials", "caged", false],
  ["partials", "curious", false],
  ["partials", "curious incident", true],
  ["partials", "jane", true],
  ["partials", "jane austen", false],
  ["partials", "great", false],
  ["partials", "gatsby", true],
  ["partials", "war", false],
];

async function main() {
  let failed = 0;
  for (const [id, typed, expect] of cases) {
    const def = byId[id];
    if (!def) {
      console.log("FAIL missing prompt", id);
      failed += 1;
      continue;
    }
    const hit = await resolveShelfleAnswer(def, typed, { openLibrary: false });
    if (Boolean(hit) !== expect) {
      console.log("FAIL", id, JSON.stringify(typed), "got", hit?.title || null);
      failed += 1;
    }
  }

  for (const typed of ["catcher", "curious", "absolutely", "caged bird sings by"]) {
    const expect = typed !== "caged bird sings by";
    if (isShortOfTitle(byId["partials"]!, typed) !== expect) {
      console.log("FAIL say-more", JSON.stringify(typed));
      failed += 1;
    }
  }

  console.log(failed ? `${failed} failed` : `all ${cases.length} cases passed`);
  console.log(
    "prompts",
    bank.length,
    "avg answers",
    Math.round(bank.reduce((s, p) => s + p.answers.length, 0) / bank.length)
  );
  if (failed) process.exit(1);
}

void main();
