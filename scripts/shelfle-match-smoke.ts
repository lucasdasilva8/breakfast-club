import { SHELFLE_PROMPTS } from "../src/lib/shelfle-bank";
import { mergePromptBank } from "../src/lib/shelfle-extra";
import { matchBankAnswer } from "../src/lib/shelfle-match";

const bank = mergePromptBank(SHELFLE_PROMPTS);
const byId = Object.fromEntries(bank.map((p) => [p.id, p]));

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
];

let pass = 0;
for (const [id, ans, expect] of cases) {
  const def = byId[id];
  if (!def) {
    console.log("FAIL missing prompt", id);
    continue;
  }
  const hit = matchBankAnswer(def, ans);
  const ok = Boolean(hit) === expect;
  if (!ok) {
    console.log("FAIL", id, JSON.stringify(ans), "got", hit?.title || null);
  } else pass += 1;
}

console.log(`${pass}/${cases.length} passed`);
console.log(
  "prompts",
  bank.length,
  "avg answers",
  Math.round(bank.reduce((s, p) => s + p.answers.length, 0) / bank.length)
);
if (pass !== cases.length) process.exit(1);
