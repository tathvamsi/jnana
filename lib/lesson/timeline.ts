/**
 * Timeline: what the player plays. Self-contained, so the player never needs
 * the LessonScript it was compiled from.
 */
import type { Challenge, LessonFile } from "./script";

export interface CaptionWord {
  text: string;
  /** Milliseconds from the start of the clip. */
  startMs: number;
  endMs: number;
}

export interface AudioClip {
  id: string;
  /** Path under /public. Empty if the narration has not been recorded. */
  src: string;
  startMs: number;
  durationMs: number;
  /** The narration, for captions. */
  text: string;
  /** When each word is spoken: measured if the recording was aligned, else estimated. */
  words: CaptionWord[];
  /** Whether `words` were measured from the recording. */
  aligned: boolean;
}

/** Where the teacher's pointer goes: a range in a file, or a part of the page. */
export type PointerTarget = { file: string; from: number; to: number } | { ui: "run" | "preview" | "console" | "tabs" };

/** Offsets are UTF-16 code units in the file as it is just before the event. */
export type TimelineEvent = { atMs: number } & (
  | { type: "insert"; file: string; offset: number; text: string }
  | { type: "delete"; file: string; from: number; to: number }
  | { type: "open"; file: string }
  | { type: "run" }
  | { type: "challenge-start"; challenge: Challenge }
  /** The pointer glides to the target over `glideMs`, then clicks if asked. */
  | { type: "pointer"; target: PointerTarget; glideMs: number; click: boolean }
  /** The range is shown selected for `durationMs`. */
  | { type: "highlight"; file: string; from: number; to: number; durationMs: number }
  | { type: "preview"; open: boolean }
  | { type: "scroll"; file: string; offset: number }
);

export interface Timeline {
  lessonId: string;
  /** Source language; non-web code walkthroughs cannot be run in the browser. */
  language?: import("./script").LessonScript["language"];
  durationMs: number;
  /** The files at time 0. The first one is open. */
  files: LessonFile[];
  /** Whether the preview panel is open at time 0. A lesson that never shows or hides it keeps it open. */
  previewOpenAtStart: boolean;
  audio: AudioClip[];
  /** Sorted by atMs; events with equal atMs apply in array order. */
  events: TimelineEvent[];
}
