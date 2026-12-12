/** Rewrites lessons saved as steps into beats. Safe to run twice. npx tsx scripts/migrate-lessons.ts */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseLesson } from "../lib/lesson/legacy";

const root = path.join(import.meta.dirname, "..");
for (const shelf of ["lessons", "drafts"]) {
  const folder = path.join(root, "content", shelf);
  let names: string[] = [];
  try { names = readdirSync(folder).filter((n) => n.endsWith(".json")); } catch { continue; }
  for (const name of names) {
    const file = path.join(folder, name);
    const data = JSON.parse(readFileSync(file, "utf8"));
    if (!("steps" in data)) continue;
    writeFileSync(file, `${JSON.stringify(parseLesson(data), null, 2)}\n`);
    console.log(`migrated ${shelf}/${name}`);
  }
}
