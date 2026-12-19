/**
 * Generates a batch of planned lessons: teacher → director → browser verify → voice → draft.
 * npx tsx scripts/generate-module.ts js-if-else js-switch ...
 * Skips lessons whose draft already exists unless --force. Continues past failures.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { loadCurriculum } from "../lib/curriculum/load";
import { briefFor, courseOf, isScrimLanguage, planOf } from "../lib/curriculum/plan";
import { createSession } from "../lib/generate/providers";
import { directLesson, writeTeacherScript } from "../lib/generate/pipeline";
import { formatReport } from "../lib/generate/quality";
import { verifyLesson } from "../lib/generate/verify";
import { systemPrompt } from "../lib/generate/lesson";
import { compile } from "../lib/lesson/compile";
import { loadEnv } from "../lib/env";
import { whisperAligner } from "../lib/tts/align";
import { createEngine } from "../lib/tts/engine";
import { voiceLesson } from "../lib/tts/voice";

const VOICE = "Magpie-Multilingual.HI-IN.Sofia";
const root = path.join(import.meta.dirname, "..");
const log = (m: string) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${m}`);

async function generateOne(id: string, env: Record<string, string | undefined>, force: boolean) {
  const draftFile = path.join(root, "content", "drafts", `draft-${id}.json`);
  const teacherFile = path.join(root, "content", "teacher", `draft-${id}.json`);
  if (existsSync(draftFile) && !force) return log(`${id}: draft exists, skipping`);

  const { curriculum, errors } = loadCurriculum(root);
  if (errors.length) log(`${id}: curriculum warnings:\n${errors.slice(0, 5).join("\n")}`);
  const courseId = courseOf(curriculum, id);
  const course = courseId ? planOf(curriculum, courseId) : null;
  const planned = course && briefFor(course, id);
  if (!planned) throw new Error(`${id} is not in the course plan`);
  if (!isScrimLanguage(planned.language)) throw new Error(`The ${planned.language} roadmap is published as a plan; interactive lessons for this language are not supported yet.`);
  const request = { topic: planned.topic, level: planned.level, language: planned.language };
  log(`${id}: "${planned.topic}" (${planned.level}) — brief: ${planned.brief.slice(0, 120)}`);

  const read = (name: string) => readFileSync(path.join(root, "prompts", name), "utf8");
  const brief = `Course context (what came before and what comes next): ${planned.brief}\nWrite the lesson for exactly this topic: ${planned.topic}`;

  let teacher;
  if (existsSync(teacherFile) && !force) {
    teacher = JSON.parse(readFileSync(teacherFile, "utf8"));
    log(`${id}: reusing saved teacher script`);
  } else {
    log(`${id}: pass 1, teacher…`);
    teacher = await writeTeacherScript(
      { ...request, topic: `${request.topic}\n${brief}` },
      createSession(env, read("teacher.md")),
      (m) => log(`${id}: ${m}`),
    );
    mkdirSync(path.dirname(teacherFile), { recursive: true });
    writeFileSync(teacherFile, `${JSON.stringify(teacher, null, 2)}\n`);
    log(`${id}: teacher saved (${teacher.beats.length} beats)`);
  }

  log(`${id}: pass 2, director…`);
  const directed = await directLesson(
    teacher,
    request,
    createSession(env, systemPrompt(read("director.md"))),
    (m) => log(`${id}: ${m}`),
    { verify: (lesson) => verifyLesson(lesson) },
  );
  let lesson = { ...directed.lesson, id: `draft-${id}` };

  log(`${id}: directing done (${directed.attempts} attempts). Voicing with ${VOICE}…`);
  const engine = createEngine("nvidia", { voice: VOICE, env, root });
  const voiced = await voiceLesson(lesson, engine, path.join(root, "public"), {
    force,
    align: whisperAligner(env, root),
  });
  lesson = voiced.lesson;

  mkdirSync(path.dirname(draftFile), { recursive: true });
  writeFileSync(draftFile, `${JSON.stringify(lesson, null, 2)}\n`);
  await voiced.prune();
  const aligned = lesson.beats.filter((b) => b.audio?.words).length;
  log(`${id}: DONE — ${lesson.beats.length} beats (${voiced.created} clips made, ${aligned} aligned), ~${Math.round(compile(lesson).durationMs / 1000)}s, ${directed.attempts} director attempt(s)`);
  console.log(formatReport(lesson, directed.findings));
}

async function main() {
  loadEnv(root);
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { force: { type: "boolean", default: false } },
  });
  if (!positionals.length) throw new Error("Usage: npx tsx scripts/generate-module.ts <lesson-id>... [--force]");
  const env = {
    ...process.env,
    NVIDIA_TTS_PYTHON: process.env.NVIDIA_TTS_PYTHON || path.join(process.env.HOME || "", ".local/share/codescrim-tts/bin/python"),
    ALIGN_PYTHON: process.env.ALIGN_PYTHON || path.join(process.env.HOME || "", ".local/share/codescrim-tts/bin/python"),
  };
  const failed: string[] = [];
  for (const id of positionals) {
    try {
      await generateOne(id, env, values.force);
    } catch (error) {
      failed.push(id);
      console.error(`[${new Date().toISOString().slice(11, 19)}] ${id}: FAILED — ${(error as Error).message}`);
    }
  }
  console.log(failed.length ? `\nDone with failures: ${failed.join(", ")}` : "\nAll lessons generated.");
  if (failed.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
