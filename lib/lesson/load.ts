/**
 * Reads lessons from /content/lessons. Server only. The reads are synchronous so
 * that Next can prerender lesson pages.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { parseLesson } from "./legacy";
import type { LessonScript } from "./script";

/** Drafts are the Studio's unpublished lessons. */
export type Shelf = "lessons" | "drafts";

const folderOf = (shelf: Shelf) => path.join(process.cwd(), "content", shelf);

export function lessonIds(shelf: Shelf = "lessons"): string[] {
  const folder = folderOf(shelf);
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((n) => n.endsWith(".json"))
    .map((n) => n.slice(0, -".json".length));
}

/** Null if there is no such lesson. Throws if the file is not a valid script. */
export function loadLesson(id: string, shelf: Shelf = "lessons"): LessonScript | null {
  // Only ids that match a file are read, so the id cannot escape the folder.
  if (!lessonIds(shelf).includes(id)) return null;
  const json = readFileSync(path.join(folderOf(shelf), `${id}.json`), "utf8");
  // parseLesson checks the file against the Zod schema and throws if it is not a valid script.
  const lesson = parseLesson(JSON.parse(json));
  if (process.env.NODE_ENV !== "production") {
    const unaligned = lesson.beats.filter((b) => b.audio && !b.audio.words?.length).length;
    if (unaligned > 0) {
      console.warn(
        `[codescrim] lesson "${id}": ${unaligned} beat(s) have no word timings, so captions show whole sentences. ` +
          `Run: npx tsx scripts/voice-lesson.ts ${id}`,
      );
    }
  }
  return lesson;
}

/** When the lesson's file last changed, as an ISO date. Null if there is no such lesson. */
export function lessonUpdatedAt(id: string, shelf: Shelf = "lessons"): string | null {
  if (!lessonIds(shelf).includes(id)) return null;
  return statSync(path.join(folderOf(shelf), `${id}.json`)).mtime.toISOString();
}
