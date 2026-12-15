/**
 * Shelfle domain barrel — prefer importing from `@/lib/shelfle` in new code.
 *
 * Layout:
 *  - day-banks.ts        → lock curated (+ optional OL enrich) answer banks per day
 *  - validate-answer.ts  → accept / reject / autocorrect player answers
 *  - ../shelfle-bank.ts  → curated answers + prompt defs
 *  - ../shelfle-match.ts → fuzzy title matching
 *  - ../shelfle-resolve.ts → bank + Open Library resolve
 *  - ../daily-game.ts    → day lock, scoring, leaderboard
 */
export {
  validateShelfleAnswer,
  type ValidatedAnswer,
} from "@/lib/shelfle/validate-answer";
export {
  buildLockedBanksFromDefs,
  parseAnswerBanks,
  type LockedPromptBank,
} from "@/lib/shelfle/day-banks";