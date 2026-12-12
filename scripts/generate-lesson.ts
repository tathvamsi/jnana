/**
 * Two passes: a teacher writes the voice, a director anchors actions to words.
 * npx tsx scripts/generate-lesson.ts --topic "JavaScript for loops" --level beginner
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { slugify, systemPrompt } from "../lib/generate/lesson";
import { directLesson, writeTeacherScript, type TeacherScript } from "../lib/generate/pipeline";
import { formatReport } from "../lib/generate/quality";
import { createSession } from "../lib/generate/providers";
import { verifyLesson } from "../lib/generate/verify";
import { loadEnv } from "../lib/env";
import { compile } from "../lib/lesson/compile";
import { lessonScriptSchema } from "../lib/lesson/script";

const USAGE = `Usage: npx tsx scripts/generate-lesson.ts --topic "..." [options]
  --level     beginner (default), intermediate or advanced
  --language  javascript (default), html or css
  --id        file name and lesson id (default: made from the topic)
  --model     minimax (default), nemotron, or a full model id
  --teacher   reuse a saved teacher script (content/teacher/<id>.json) and run only the director
  --force     overwrite an existing lesson`;

async function main() {
  const root = path.join(import.meta.dirname, "..");
  loadEnv(root);

  const { values } = parseArgs({
    options: {
      topic: { type: "string" },
      level: { type: "string", default: "beginner" },
      language: { type: "string", default: "javascript" },
      id: { type: "string" },
      model: { type: "string" },
      teacher: { type: "string" },
      force: { type: "boolean", default: false },
      help: { type: "boolean", default: false },
    },
  });
  if (values.help) return console.log(USAGE);

  const { shape } = lessonScriptSchema;
  const level = shape.level.safeParse(values.level);
  const language = shape.language.safeParse(values.language);
  const topic = values.topic?.trim() ?? "";
  const slug = values.id || slugify(topic);
  if (!slug || !level.success || !language.success) throw new Error(USAGE);

  const folder = path.join(root, "content", "lessons");
  const file = path.join(folder, `${slug}.json`);
  if (existsSync(file) && !values.force) throw new Error(`${path.relative(root, file)} exists. Use --force to overwrite it.`);

  const request = { topic, level: level.data, language: language.data };
  const env = { ...process.env, ...(values.model && { LLM_MODEL: values.model }) };
  const read = (name: string) => readFileSync(path.join(root, "prompts", name), "utf8");
  const teacherFile = path.join(root, "content", "teacher", `${slug}.json`);

  let teacher: TeacherScript;
  if (values.teacher) {
    teacher = JSON.parse(readFileSync(path.resolve(values.teacher), "utf8"));
    console.log(`Using the teacher script ${values.teacher}.`);
  } else {
    console.log(`Pass 1, the teacher: writing "${topic}".`);
    teacher = await writeTeacherScript(request, createSession(env, read("teacher.md")), console.warn);
    mkdirSync(path.dirname(teacherFile), { recursive: true });
    writeFileSync(teacherFile, `${JSON.stringify(teacher, null, 2)}\n`);
    console.log(`Saved ${path.relative(root, teacherFile)}.`);
  }

  console.log("Pass 2, the director: anchoring actions to words.");
  const directed = await directLesson(
    teacher,
    request,
    createSession(env, systemPrompt(read("director.md"))),
    console.warn,
    { verify: verifyLesson },
  );
  const lesson = { ...directed.lesson, id: slug };

  mkdirSync(folder, { recursive: true });
  writeFileSync(file, `${JSON.stringify(lesson, null, 2)}\n`);
  console.log(formatReport(lesson, directed.findings));
  console.log(`Saved ${path.relative(root, file)} (about ${Math.round(compile(lesson).durationMs / 1000)} seconds, ${directed.attempts} director attempt(s)).`);
  console.log(`Next: npx tsx scripts/voice-lesson.ts ${slug}`);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
