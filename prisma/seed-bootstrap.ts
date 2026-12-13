/**
 * Idempotent bootstrap for deploys / empty databases.
 * Seeds popular books (if the catalog is thin) and starter margin notes.
 *
 *   npm run seed:bootstrap
 */
import { spawnSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function run(script: string) {
  const result = spawnSync("npx", ["tsx", script], {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    throw new Error(`${script} failed with code ${result.status}`);
  }
}

async function main() {
  const bookCount = await prisma.book.count();
  const commentCount = await prisma.comment.count();

  if (bookCount < 12) {
    console.log(`Catalog has ${bookCount} books — seeding popular titles…`);
    run("prisma/seed-books.ts");
  } else {
    console.log(`Catalog already has ${bookCount} books — skipping book seed.`);
  }

  const commentsAfter = await prisma.comment.count();
  if (commentsAfter < 8) {
    console.log(
      `Only ${commentsAfter} margin notes — seeding starter conversations…`
    );
    run("prisma/seed-notes.ts");
  } else {
    console.log(
      `Found ${commentsAfter} margin notes — skipping conversation seed.`
    );
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
