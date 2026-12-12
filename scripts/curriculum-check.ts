/** npm run curriculum:check: validates every path, course, module and lesson. */
import { loadCurriculum, loadPublished } from "../lib/curriculum/load";
import { validateCurriculum } from "../lib/curriculum/validate";

const root = process.cwd();
const { curriculum, errors: fileErrors } = loadCurriculum(root);
const report = validateCurriculum(curriculum, { published: loadPublished(root) });
const errors = [...fileErrors, ...report.errors];

const table = (title: string, rows: string[][]) => {
  if (!rows.length) return;
  const widths = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i].length)));
  console.log(`\n${title}`);
  for (const row of rows) console.log("  " + row.map((cell, i) => cell.padEnd(widths[i])).join("  "));
};

table("Courses", [
  ["course", "lessons", "watch (h)", "stated (h)"],
  ...report.courses.map((c) => [c.id, String(c.lessons), String(c.hours), String(c.declaredHours)]),
]);
table("Paths", [
  ["path", "watch (h)", "stated (h)"],
  ...report.paths.map((p) => [p.id, String(p.hours), String(p.declaredHours)]),
]);
if (report.warnings.length) console.log(`\nWarnings\n${report.warnings.map((w) => `  - ${w}`).join("\n")}`);
if (errors.length) {
  console.error(`\n${errors.length} problem${errors.length === 1 ? "" : "s"}\n${errors.map((e) => `  - ${e}`).join("\n")}`);
  process.exit(1);
}
console.log("\nThe curriculum is valid.");
