/** Reads /content/paths, /courses, /modules and /curriculum/lessons.json. Server only. */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { compile } from "../lesson/compile";
import { parseLesson } from "../lesson/legacy";
import { courseSchema, lessonMetaSchema, moduleSchema, pathSchema, type Curriculum } from "./schema";
import type { PublishedLesson } from "./validate";

export const LESSONS_FILE = path.join("content", "curriculum", "lessons.json");

/** Parses what is on disk. A file that does not parse is an error, not an exception. */
export function loadCurriculum(root = process.cwd()): { curriculum: Curriculum; errors: string[] } {
  const errors: string[] = [];

  const parse = <T>(schema: z.ZodType<T>, file: string, data: unknown): T | null => {
    const result = schema.safeParse(data);
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      errors.push(`${file}: ${issue.path.join(".") || "(file)"}: ${issue.message}`);
    }
    return null;
  };
  const read = (file: string): unknown => {
    try {
      return JSON.parse(readFileSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ root, file), "utf8"));
    } catch (error) {
      errors.push(`${file}: ${(error as Error).message}`);
      return undefined;
    }
  };
  const folder = <T extends { id: string }>(name: string, schema: z.ZodType<T>): T[] => {
    const dir = path.join(root, "content", name);
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .sort()
      .flatMap((f) => {
        const file = path.join("content", name, f);
        const item = parse(schema, file, read(file));
        // The file name is the id, so the two cannot disagree.
        if (item && item.id !== f.slice(0, -5)) {
          errors.push(`${file}: the id "${item.id}" must match the file name`);
        }
        return item ? [item] : [];
      });
  };

  const lessonsFile = path.join(root, LESSONS_FILE);
  const lessons = existsSync(lessonsFile) ? parse(z.array(lessonMetaSchema), LESSONS_FILE, read(LESSONS_FILE)) : [];
  return {
    errors,
    curriculum: {
      paths: folder("paths", pathSchema),
      courses: folder("courses", courseSchema),
      modules: folder("modules", moduleSchema),
      lessons: lessons ?? [],
    },
  };
}

/** The scrims already in /content/lessons, by id. */
export function loadPublished(root = process.cwd()): Map<string, PublishedLesson> {
  const dir = path.join(root, "content", "lessons");
  const found = new Map<string, PublishedLesson>();
  if (!existsSync(dir)) return found;
  for (const name of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    let script;
    try {
      script = parseLesson(JSON.parse(readFileSync(path.join(dir, name), "utf8")));
    } catch {
      continue;
    }
    found.set(script.id, {
      durationSec: Math.round(compile(script).durationMs / 1000),
      hasChallenge: script.beats.some((b) => b.actions.some((a) => a.do === "challenge")),
    });
  }
  return found;
}
