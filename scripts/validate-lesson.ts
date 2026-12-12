/**
 * The quality gate, on a lesson already written. Exits 1 if it fails.
 * npx tsx scripts/validate-lesson.ts js-hello-world [--no-browser]
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { checkQuality, formatReport } from "../lib/generate/quality";
import { verifyLesson } from "../lib/generate/verify";
import { compile } from "../lib/lesson/compile";
import { parseLesson } from "../lib/lesson/legacy";

async function main() {
  const root = path.join(import.meta.dirname, "..");
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { "no-browser": { type: "boolean", default: false } },
  });
  const [name] = positionals;
  if (!name) throw new Error("Usage: npx tsx scripts/validate-lesson.ts <lesson id or .json file> [--no-browser]");
  const file = name.endsWith(".json") ? path.resolve(name) : path.join(root, "content", "lessons", `${name}.json`);
  if (!existsSync(file)) throw new Error(`No lesson at ${file}`);

  const lesson = parseLesson(JSON.parse(readFileSync(file, "utf8")));
  const timeline = compile(lesson);
  const findings = checkQuality(lesson, timeline);
  const browser = values["no-browser"] ? [] : await verifyLesson(lesson);

  const aligned = timeline.audio.filter((c) => c.aligned).length;
  console.log(formatReport(lesson, findings, browser));
  console.log(
    `  checked: ${timeline.events.length} events, ${timeline.audio.length} beats (${aligned} with measured word timings), ` +
      `code runs${values["no-browser"] ? " not checked" : " and challenge tests passed in a browser"}`,
  );
  if (findings.length || browser.length) process.exitCode = 1;
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
