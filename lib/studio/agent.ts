/** The Studio's agent: writes or revises a draft, tries it, voices and saves it. */
import { existsSync } from "node:fs";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { readdir } from "node:fs/promises";
import { generateLesson, slugify, type Session } from "../generate/lesson";
import { planLessons, type Plan } from "../curriculum/plan";
import { compile } from "../lesson/compile";
import { parseLesson } from "../lesson/legacy";
import { lessonScriptSchema, type LessonScript } from "../lesson/script";
import type { TtsEngine } from "../tts/engine";
import { voiceLesson } from "../tts/voice";

const DRAFT = "draft-";
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RUNNABLE_LANGUAGES = new Set(["javascript", "html", "css"]);

export interface DraftSummary {
  id: string;
  lesson: LessonScript & { steps: ReturnType<typeof stepsView> };
  seconds: number;
  /** How far into the lesson the challenge comes, 0 to 100. */
  challengePercent: number | null;
  voiced: boolean;
}

export type AgentEvent =
  | { type: "status"; text: string }
  | ({ type: "draft" } & DraftSummary)
  | { type: "published"; id: string }
  | { type: "plan"; course: Plan; status: Record<string, "published" | "draft">; drafts: DraftSummary[] }
  | { type: "error"; message: string };

export interface DraftRequest {
  /** A new lesson's topic, or the change wanted in an existing draft. */
  message: string;
  level?: LessonScript["level"];
  language?: LessonScript["language"];
  /** The draft to change. */
  draftId?: string;
  /** A lesson from a course plan. The draft is named after it. */
  lessonId?: string;
  /** What the plan says about that lesson and its neighbours. */
  brief?: string;
}

export interface AgentDeps {
  /** The project folder. */
  root: string;
  session: Session;
  verify: (lesson: LessonScript) => Promise<string[]>;
  /** Throws if no voice is set up. */
  engine: () => TtsEngine;
  emit: (event: AgentEvent) => void;
}

const draftFile = (root: string, id: string) => path.join(root, "content", "drafts", `${id}.json`);

export async function readDraft(root: string, id: string): Promise<LessonScript> {
  // The id becomes a file name, so nothing but a draft slug gets through.
  if (!id.startsWith(DRAFT) || !SLUG.test(id)) throw new Error("Not a draft id.");
  return parseLesson(JSON.parse(await readFile(draftFile(root, id), "utf8")));
}

/** Lists valid saved drafts for the Studio shelf. */
export async function listDrafts(root: string): Promise<DraftSummary[]> {
  const directory = path.join(root, "content", "drafts");
  const files = await readdir(directory).catch(() => [] as string[]);
  const ids = files.filter((file) => file.endsWith(".json")).map((file) => file.slice(0, -5));
  const results = await Promise.all(ids.map(async (id) => {
    try {
      return summarize(await readDraft(root, id));
    } catch {
      return null;
    }
  }));
  return results.filter((draft): draft is DraftSummary => draft !== null);
}

/** The lesson as the older flat list of steps, which is what the studio shows. Pointing and highlighting are left out. */
export function stepsView(lesson: LessonScript) {
  type View = { kind: "say" | "type" | "replace" | "open" | "run" | "challenge"; text?: string; file?: string; with?: string; prompt?: string };
  const steps: View[] = [];
  for (const beat of lesson.beats) {
    steps.push({ kind: "say", text: beat.say });
    for (const a of beat.actions) {
      if (a.do === "type") steps.push({ kind: "type", text: a.text, file: a.file });
      else if (a.do === "replace") steps.push({ kind: "replace", file: a.file, text: a.find, with: a.with });
      else if (a.do === "delete") steps.push({ kind: "replace", file: a.file, text: a.find, with: "" });
      else if (a.do === "openFile") steps.push({ kind: "open", file: a.file });
      else if (a.do === "run") steps.push({ kind: "run" });
      else if (a.do === "challenge") steps.push({ kind: "challenge", prompt: a.prompt });
    }
  }
  return steps;
}

export function summarize(lesson: LessonScript): DraftSummary {
  const { durationMs, events } = compile(lesson);
  const at = events.find((e) => e.type === "challenge-start")?.atMs;
  return {
    id: lesson.id,
    lesson: { ...lesson, steps: stepsView(lesson) },
    seconds: Math.round(durationMs / 1000),
    challengePercent: at === undefined ? null : Math.round((100 * at) / durationMs),
    voiced: lesson.beats.every((b) => b.audio !== undefined),
  };
}

const withoutAudio = (lesson: LessonScript) =>
  JSON.stringify(lesson, (key, value) => (key === "audio" ? undefined : value));

export async function runDraft(request: DraftRequest, deps: AgentDeps): Promise<void> {
  const { root, session, emit } = deps;
  const status = (text: string) => emit({ type: "status", text });
  const message = request.message.trim();
  if (!message) throw new Error("Say what you want.");

  const current = request.draftId ? await readDraft(root, request.draftId) : null;
  const topic = current?.topic ?? message.slice(0, 120);
  const id =
    current?.id ??
    (request.lessonId
      ? `${DRAFT}${request.lessonId}`
      : `${DRAFT}${slugify(topic).slice(0, 40).replace(/-+$/, "")}`);
  if (!SLUG.test(id)) throw new Error("Describe the topic with a few words in English letters.");

  status(current ? "Rewriting the lesson…" : "Writing the lesson…");
  const level = current?.level ?? request.level ?? "beginner";
  const language = current?.language ?? request.language ?? "javascript";
  const runnable = RUNNABLE_LANGUAGES.has(language);
  const mode = runnable
    ? "Use the normal interactive format with runnable code and one auto-checked challenge."
    : "Use narrated source-code walkthrough mode. Do not add a run action or auto-checked challenge; finish with a spoken pause-and-try task.";
  let revision = 0;
  const generated = await generateLesson(
    { topic, level, language },
    session,
    () => {
      revision += 1;
      status(runnable
        ? `Reviewing and refining the lesson draft · pass ${revision}…`
        : `Refining the narrated walkthrough · pass ${revision}…`);
    },
    {
      opening: current
        ? `This is the current lesson:\n${withoutAudio(current)}\n\n` +
          `Change it like this: ${message}\n${mode}\nSend the whole lesson as one JSON object.`
        : request.brief
          ? `Write a lesson.\nTopic: ${topic}\nLevel: ${level}\nProgramming language: ${language}\n${mode}\n${request.brief}`
          : undefined,
      verify: async (lesson) => {
        if (!runnable) return [];
        status("Trying the code and the challenge in a browser…");
        return deps.verify(lesson);
      },
    },
  );
  let lesson: LessonScript = { ...generated, id };

  let prune = async () => {};
  try {
    status("Recording the narration…");
    ({ lesson, prune } = await voiceLesson(lesson, deps.engine(), path.join(root, "public")));
  } catch (error) {
    status(`The draft is silent: ${(error as Error).message}`);
  }

  await mkdir(path.dirname(draftFile(root, id)), { recursive: true });
  await writeFile(draftFile(root, id), `${JSON.stringify(lesson, null, 2)}\n`);
  await prune();
  emit({ type: "draft", ...summarize(lesson) });
}

/** Copies a draft, with its recordings, to the published lessons. */
export async function publishDraft(root: string, draftId: string, overwrite = false) {
  const draft = await readDraft(root, draftId);
  const id = draftId.slice(DRAFT.length);
  const file = path.join(root, "content", "lessons", `${id}.json`);
  if (existsSync(file) && !overwrite) {
    throw new Error(`A lesson called "${id}" is already published.`);
  }

  const audio = (name: string) => path.join(root, "public", "audio", name);
  if (existsSync(audio(draftId))) {
    await rm(audio(id), { recursive: true, force: true });
    await cp(audio(draftId), audio(id), { recursive: true });
  }
  const lesson: LessonScript = {
    ...draft,
    id,
    beats: draft.beats.map((beat) =>
      beat.audio
        ? { ...beat, audio: { ...beat.audio, src: beat.audio.src.replace(`/${draftId}/`, `/${id}/`) } }
        : beat,
    ),
  };
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(lessonScriptSchema.parse(lesson), null, 2)}\n`);
  return id;
}

/** Which lessons of a course are published, and which only have a draft. */
export async function courseStatus(root: string, course: Plan) {
  const names = async (shelf: string) =>
    new Set(
      await readdir(path.join(root, "content", shelf))
        .then((files) => files.filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)))
        .catch(() => [] as string[]),
    );
  const [published, drafts] = await Promise.all([names("lessons"), names("drafts")]);
  const status: Record<string, "published" | "draft"> = {};
  for (const { id } of planLessons(course)) {
    if (published.has(id)) status[id] = "published";
    else if (drafts.has(`${DRAFT}${id}`)) status[id] = "draft";
  }
  return status;
}
