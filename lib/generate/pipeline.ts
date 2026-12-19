/**
 * Two passes. The teacher writes what is said and what the code builds. The director anchors actions
 * to words. The quality gate rejects what feels wrong and the director tries again.
 */
import { z } from "zod";
import { compile } from "../lesson/compile";
import { lessonScriptSchema, challengeSchema, fileSchema, type LessonScript } from "../lesson/script";
import { wordsOf } from "../lesson/words";
import { slugify, type Request, type Session } from "./lesson";
import { checkQuality, formatReport, type Finding } from "./quality";

export const WPM = 140;
export const MAX_ATTEMPTS = 3;
export const SPOKEN = { minWords: 260, maxWords: 600, maxBeatWords: 45, maxSentenceWords: 24 } as const;
const EXECUTABLE_LANGUAGES = new Set(["javascript", "html", "css"]);

export const teacherSchema = z.strictObject({
  title: z.string().trim().min(1),
  files: z.array(fileSchema).min(1),
  beats: z
    .array(
      z.strictObject({
        say: z.string().trim().min(1),
        show: z.string().trim().min(1),
        pauseAfterMs: z.int().min(0).max(700).default(180),
      }),
    )
    .min(6),
  /** The ideas the lesson teaches. The narration may use technical terms only if they are here or in the code. */
  concepts: z.array(z.string().trim().min(1)).max(8).default([]),
  challengeBeat: z.int().min(0).optional(),
  challenge: challengeSchema.optional(),
});
export type TeacherScript = z.infer<typeof teacherSchema>;

/** Characters that mean the teacher read code aloud instead of saying it. */
const CODE_IN_SPEECH = /[`;{}=<>()[\]]|=>|\$\{/;

export function checkTeacher(data: unknown, request?: Pick<Request, "language">): { ok: true; script: TeacherScript } | { ok: false; errors: string[] } {
  const parsed = teacherSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) };
  }
  const script = parsed.data;
  const errors: string[] = [];
  const words = script.beats.reduce((n, b) => n + wordsOf(b.say).length, 0);
  if (words < SPOKEN.minWords || words > SPOKEN.maxWords) {
    errors.push(`beats: ${words} spoken words, but a lesson needs ${SPOKEN.minWords} to ${SPOKEN.maxWords} (2 to 4 minutes at ${WPM} words a minute)`);
  }
  script.beats.forEach((beat, i) => {
    const n = wordsOf(beat.say).length;
    if (n > SPOKEN.maxBeatWords) errors.push(`beats.${i}.say: ${n} words; keep a beat to ${SPOKEN.maxBeatWords} or fewer`);
    if (CODE_IN_SPEECH.test(beat.say)) errors.push(`beats.${i}.say: has code symbols. Say what the code does in words; put the code in "show".`);
    for (const sentence of beat.say.split(/(?<=[.!?])\s+/)) {
      if (wordsOf(sentence).length > SPOKEN.maxSentenceWords) errors.push(`beats.${i}.say: a sentence is over ${SPOKEN.maxSentenceWords} words. Break it up.`);
    }
  });
  const executable = EXECUTABLE_LANGUAGES.has(request?.language ?? "javascript");
  if (executable && (!script.challenge || script.challengeBeat === undefined)) errors.push("challenge: executable lessons need one auto-checked learner challenge");
  if (!executable && (script.challenge || script.challengeBeat !== undefined)) errors.push("challenge: non-executable language walkthroughs use a pause-and-try task without auto-checking");
  if (script.challengeBeat !== undefined && script.challengeBeat >= script.beats.length - 1) errors.push("challengeBeat: at least one beat (the recap) must follow it");
  else if (script.challengeBeat !== undefined && script.challengeBeat < Math.floor(script.beats.length * 0.6)) errors.push("challengeBeat: the challenge belongs near the end, about 85% of the way in");
  return errors.length ? { ok: false, errors } : { ok: true, script };
}

const parseJson = (reply: string): { ok: true; data: unknown } | { ok: false; error: string } => {
  try {
    return { ok: true, data: JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1)) };
  } catch (error) {
    return { ok: false, error: `The reply is not valid JSON: ${(error as Error).message}` };
  }
};

/** Pass 1. */
export async function writeTeacherScript(request: Request, session: Session, report: (m: string) => void = () => {}): Promise<TeacherScript> {
  const mode = EXECUTABLE_LANGUAGES.has(request.language)
    ? "Include one runnable code demo and one auto-checked challenge."
    : "Create a narrated code walkthrough. Do not include run actions or an auto-checked challenge; end with a spoken pause-and-try task.";
  let message = `Write a lesson.\nTopic: ${request.topic}\nLevel: ${request.level}\nProgramming language: ${request.language}\n${mode}`;
  for (let attempt = 0; ; attempt++) {
    const json = parseJson(await session(message));
    const checked = json.ok ? checkTeacher(json.data, request) : { ok: false as const, errors: [json.error] };
    if (checked.ok) return checked.script;
    const list = checked.errors.slice(0, 20).map((e) => `- ${e}`).join("\n");
    if (attempt === MAX_ATTEMPTS) throw new Error(`The teacher script was rejected ${attempt + 1} times:\n${list}`);
    report(`Teacher pass ${attempt + 1} rejected:\n${list}`);
    message = `That script was rejected:\n${list}\n\nSend the whole corrected JSON object.`;
  }
}

export interface DirectOptions {
  /** Browser checks: the code runs and the challenge tests pass. Returns errors. */
  verify?: (lesson: LessonScript) => Promise<string[]>;
}

export interface Directed {
  lesson: LessonScript;
  findings: Finding[];
  attempts: number;
}

/** Why the director's lesson is not acceptable, or nothing. */
export function checkDirected(
  data: unknown,
  teacher: TeacherScript,
  request: Request,
): { ok: true; lesson: LessonScript } | { ok: false; errors: string[] } {
  const draft = { ...(data as object), ...request, concepts: teacher.concepts, id: slugify(request.topic) } as { beats?: { say?: string; audio?: unknown }[] };
  for (const beat of draft.beats ?? []) delete beat?.audio;
  const parsed = lessonScriptSchema.safeParse(draft);
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) };
  const lesson = parsed.data;
  const errors: string[] = [];
  if (lesson.beats.length !== teacher.beats.length) {
    errors.push(`beats: there must be exactly ${teacher.beats.length} beats, one for each of the teacher's; there are ${lesson.beats.length}`);
  } else {
    lesson.beats.forEach((beat, i) => {
      if (beat.say.trim() !== teacher.beats[i].say.trim()) errors.push(`beats.${i}.say: must be copied exactly from the teacher`);
    });
  }
  const challenges = lesson.beats.flatMap((b, i) => b.actions.filter((a) => a.do === "challenge").map(() => i));
  if (EXECUTABLE_LANGUAGES.has(request.language)) {
    if (challenges.length !== 1 || challenges[0] !== teacher.challengeBeat) {
      errors.push(`There must be exactly one challenge action, in beat ${(teacher.challengeBeat ?? 0) + 1}.`);
    }
  } else if (challenges.length > 0) {
    errors.push("Non-executable language walkthroughs must not include auto-checked challenge actions.");
  }
  if (!EXECUTABLE_LANGUAGES.has(request.language) && lesson.beats.some((beat) => beat.actions.some((action) => action.do === "run"))) {
    errors.push("Non-executable language walkthroughs must not include run actions.");
  }
  return errors.length ? { ok: false, errors } : { ok: true, lesson };
}

/** Pass 2, with the quality gate. */
export async function directLesson(
  teacher: TeacherScript,
  request: Request,
  session: Session,
  report: (m: string) => void = () => {},
  { verify }: DirectOptions = {},
): Promise<Directed> {
  let message =
    `Direct this lesson.\n${JSON.stringify({ ...teacher, files: teacher.files })}\n` +
    `Send the whole lesson as one JSON object.`;
  for (let attempt = 0; ; attempt++) {
    const json = parseJson(await session(message));
    let errors: string[] = [];
    let findings: Finding[] = [];
    let lesson: LessonScript | undefined;
    if (!json.ok) errors = [json.error];
    else {
      const checked = checkDirected(json.data, teacher, request);
      if (!checked.ok) errors = checked.errors;
      else {
        lesson = checked.lesson;
        findings = checkQuality(lesson, compile(lesson));
        errors = findings.map((f) => `[${f.rule}] ${f.message}`);
        if (!errors.length && verify) errors = (await verify(lesson)).map((e) => `[browser] ${e}`);
      }
    }
    if (lesson && !errors.length) return { lesson, findings, attempts: attempt + 1 };
    const list = errors.slice(0, 25).map((e) => `- ${e}`).join("\n");
    if (attempt === MAX_ATTEMPTS) throw new Error(`The director's lesson was rejected ${attempt + 1} times:\n${list}`);
    report(`Director pass ${attempt + 1} rejected:\n${list}`);
    message = `That lesson was rejected:\n${list}\n\nSend the whole corrected JSON object.`;
  }
}

export { formatReport };
