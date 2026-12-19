/**
 * How the Studio uses this project's lesson tools without importing them. Reads
 * one JSON request on standard input and writes one JSON event per line.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { text } from "node:stream/consumers";
import { systemPrompt } from "../lib/generate/lesson";
import { createSession } from "../lib/generate/providers";
import { verifyLesson } from "../lib/generate/verify";
import { loadEnv } from "../lib/env";
import { loadCurriculum } from "../lib/curriculum/load";
import { briefFor, courseOf, isScrimLanguage, planOf } from "../lib/curriculum/plan";
import { courseStatus, listDrafts, publishDraft, readDraft, runDraft, summarize, type AgentEvent } from "../lib/studio/agent";
import { createEngine } from "../lib/tts/engine";

const emit = (event: AgentEvent) => process.stdout.write(`${JSON.stringify(event)}\n`);

async function main() {
  const root = path.join(import.meta.dirname, "..");
  loadEnv(root);
  const request = JSON.parse(await text(process.stdin));

  if (request.command === "publish") {
    const id = await publishDraft(root, String(request.draftId), request.overwrite === true);
    return emit({ type: "published", id });
  }
  if (request.command === "plan") {
    const { curriculum } = loadCurriculum(root);
    const course = planOf(curriculum, String(request.courseId || curriculum.courses[0]?.id));
    if (!course) throw new Error("There is no course plan.");
    const [status, drafts] = await Promise.all([courseStatus(root, course), listDrafts(root)]);
    return emit({ type: "plan", course, status, drafts });
  }
  if (request.command === "open") {
    return emit({ type: "draft", ...summarize(await readDraft(root, String(request.draftId))) });
  }
  if (request.command !== "draft") throw new Error("Unknown command.");
  if (request.lessonId) {
    const { curriculum } = loadCurriculum(root);
    const id = courseOf(curriculum, String(request.lessonId));
    const course = id ? planOf(curriculum, id) : null;
    const planned = course && briefFor(course, String(request.lessonId));
    if (!planned) throw new Error("That lesson is not in the course plan.");
    if (!isScrimLanguage(planned.language)) throw new Error(`The ${planned.language} roadmap is available, but Studio cannot create this lesson format yet.`);
    Object.assign(request, { ...planned, message: planned.topic });
  }

  const guide = readFileSync(path.join(root, "prompts", "lesson-writer.md"), "utf8");
  const tts = request.tts as { engine?: string; modelPath?: string; binaryPath?: string } | undefined;
  const ttsEnv = { ...process.env };
  if (tts?.engine === "piper" && tts.modelPath && tts.binaryPath) {
    ttsEnv.TTS_ENGINE = "piper";
    ttsEnv.PIPER_VOICE = tts.modelPath;
    ttsEnv.PIPER_BIN = tts.binaryPath;
  }
  await runDraft(request, {
    root,
    session: createSession(process.env, systemPrompt(guide)),
    verify: verifyLesson,
    engine: () =>
      createEngine(ttsEnv.TTS_ENGINE || "piper", { env: ttsEnv, root }),
    emit,
  });
}

main().catch((error: Error) => {
  emit({ type: "error", message: error.message });
  process.exitCode = 1;
});
