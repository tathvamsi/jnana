/** Asks a model for a LessonScript until it passes every check. */
import { z } from "zod";
import { compile } from "../lesson/compile";
import { parseLesson } from "../lesson/legacy";
import { lessonScriptSchema, type LessonScript } from "../lesson/script";

export const MAX_RETRIES = 3;
export const MIN_MS = 2 * 60_000;
export const MAX_MS = 5 * 60_000;
/** The challenge comes this far into the lesson or later; a wrap-up follows it. */
export const CHALLENGE_AFTER = 0.75;
const RUNNABLE_LANGUAGES = new Set(["javascript", "html", "css"]);

export interface Request {
  topic: string;
  level: LessonScript["level"];
  language: LessonScript["language"];
}

/** One conversation with a model. Each call adds a turn and returns the reply. */
export type Session = (message: string) => Promise<string>;

export const slugify = (topic: string) =>
  topic
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

/** The system prompt: the writing guide followed by the schema it must match. */
export const systemPrompt = (guide: string) =>
  `${guide.trim()}\n\n${JSON.stringify(
    // Audio is recorded later, so the model is not told about it.
    z.toJSONSchema(lessonScriptSchema, {
      override: ({ jsonSchema }) => void delete jsonSchema.properties?.audio,
    }),
  )}\n`;

export type Checked = { ok: true; lesson: LessonScript } | { ok: false; errors: string[] };

export function checkReply(reply: string, request: Request): Checked {
  let data: unknown;
  try {
    // Tolerates a markdown fence or a sentence around the object.
    data = JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1));
  } catch (error) {
    return { ok: false, errors: [`The reply is not valid JSON: ${(error as Error).message}`] };
  }

  // A model cannot know of any recordings.
  const { steps, beats } = data as { steps?: unknown; beats?: unknown };
  for (const list of [steps, beats]) {
    if (Array.isArray(list)) for (const item of list) delete item?.audio;
  }

  // The request decides these, whatever the model wrote.
  const withRequest = { ...(data as object), ...request, id: slugify(request.topic) };
  let parsed;
  try {
    // A model that still writes steps is understood too.
    parsed = { success: true as const, data: parseLesson(withRequest) };
  } catch (error) {
    const issues = error instanceof z.ZodError ? error.issues : [{ path: [], message: (error as Error).message }];
    return { ok: false, errors: issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) };
  }

  const lesson = parsed.data;
  const errors: string[] = [];
  const challenges = lesson.beats.flatMap((b, i) => b.actions.filter((a) => a.do === "challenge").map(() => i));
  const { durationMs, events } = compile(lesson);
  const challengeAt = events.find((e) => e.type === "challenge-start")?.atMs;
  if (RUNNABLE_LANGUAGES.has(request.language) && (challenges.length !== 1 || challengeAt === undefined)) {
    errors.push("beats: executable lessons must include exactly one auto-checked challenge");
  } else if (!RUNNABLE_LANGUAGES.has(request.language) && challenges.length > 0) {
    errors.push("beats: narrated code walkthroughs must not include an auto-checked challenge");
  }
  if (!RUNNABLE_LANGUAGES.has(request.language) && events.some((event) => event.type === "run")) {
    errors.push("beats: narrated code walkthroughs must not include run actions");
  }
  if (RUNNABLE_LANGUAGES.has(request.language) && challenges.length === 1 && challengeAt !== undefined) {
    if (challenges[0] === lesson.beats.length - 1) {
      errors.push("beats: after the challenge, add a beat that says what was learned and what comes next");
    }
    if (challengeAt < CHALLENGE_AFTER * durationMs) {
      errors.push("beats: the challenge must come about 90% of the way through the lesson");
    }
  }
  if (durationMs < MIN_MS || durationMs > MAX_MS) {
    errors.push(
      `beats: the lesson lasts about ${Math.round(durationMs / 1000)} seconds, ` +
        `but must last ${MIN_MS / 1000} to ${MAX_MS / 1000}`,
    );
  }
  return errors.length ? { ok: false, errors } : { ok: true, lesson };
}

export interface GenerateOptions {
  /** Replaces the first message, for example to ask for changes to a lesson. */
  opening?: string;
  /** Further checks on a lesson that passed the basic ones. Returns errors. */
  verify?: (lesson: LessonScript) => Promise<string[]>;
}

export async function generateLesson(
  request: Request,
  session: Session,
  report: (message: string) => void = () => {},
  { opening, verify }: GenerateOptions = {},
): Promise<LessonScript> {
  let message =
    opening ??
    `Write a lesson.\nTopic: ${request.topic}\nLevel: ${request.level}\n` +
      `Programming language: ${request.language}\n${RUNNABLE_LANGUAGES.has(request.language)
        ? "Include an auto-checked challenge and runnable demo."
        : "Write a narrated source-code walkthrough. Do not add run or challenge actions; finish with a spoken pause-and-try task."}`;

  for (let attempt = 0; ; attempt++) {
    let checked = checkReply(await session(message), request);
    if (checked.ok && verify) {
      const errors = await verify(checked.lesson);
      if (errors.length) checked = { ok: false, errors };
    }
    if (checked.ok) return checked.lesson;

    const list = checked.errors.slice(0, 30).map((e) => `- ${e}`).join("\n");
    if (attempt === MAX_RETRIES) {
      throw new Error(`No valid lesson after ${attempt + 1} attempts. Last errors:\n${list}`);
    }
    report(`Attempt ${attempt + 1} was rejected:\n${list}`);
    message = `That lesson was rejected:\n${list}\n\nSend the whole corrected JSON object.`;
  }
}
