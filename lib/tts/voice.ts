/** Voices the beats of a lesson, and times every word of each. */
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { clipId } from "../lesson/compile";
import type { BeatAudio, LessonScript } from "../lesson/script";
import type { Aligner } from "./align";
import type { TtsEngine } from "./engine";
import { wavDurationMs } from "./wav";

/** Names this module writes. Only such files are ever deleted. */
const CLIP_FILE = /^(say|beat)-\d+-[0-9a-f]{8}\.wav$/;

export interface Voiced {
  lesson: LessonScript;
  /** Clips made now, as opposed to reused. */
  created: number;
  /** Deletes clips the new lesson no longer uses. Call after saving it. */
  prune: () => Promise<void>;
}

async function synthesizeWithRetry(engine: TtsEngine, text: string, pacingMs: number): Promise<Buffer> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const wav = await engine.synthesize(text);
      if (pacingMs > 0) await new Promise((resolve) => setTimeout(resolve, pacingMs));
      return wav;
    } catch (error) {
      lastError = error;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
    }
  }
  throw lastError;
}

export async function voiceLesson(
  lesson: LessonScript,
  engine: TtsEngine,
  publicFolder: string,
  { force = false, pacingMs = 0, align }: { force?: boolean; pacingMs?: number; align?: Aligner } = {},
): Promise<Voiced> {
  const folder = path.join(publicFolder, "audio", lesson.id);
  await mkdir(folder, { recursive: true });
  const used = new Set<string>();
  let created = 0;

  const beats: LessonScript["beats"] = [];
  for (const [i, beat] of lesson.beats.entries()) {
    // The hash gives changed narration a new URL, so no browser plays old audio.
    const hash = createHash("sha256").update(`${engine.id}\0${beat.say}`).digest("hex");
    const name = `${clipId(i)}-${hash.slice(0, 8)}.wav`;
    const file = path.join(folder, name);
    const src = `audio/${lesson.id}/${name}`;
    used.add(name);

    const fresh = force || !existsSync(file);
    if (fresh) {
      const wav = await synthesizeWithRetry(engine, beat.say, pacingMs);
      wavDurationMs(wav); // Rejects bad output before it is kept.
      await writeFile(`${file}.part`, wav);
      await rename(`${file}.part`, file);
      created++;
    }
    const audio: BeatAudio = { src, durationMs: wavDurationMs(await readFile(file)) };
    // Alignment is kept while the recording is, and made again when it was missing or the clip is new.
    const kept = !fresh && beat.audio?.src === src ? beat.audio.words : undefined;
    if (kept) audio.words = kept;
    else if (align) audio.words = await align(file, beat.say);
    beats.push({ ...beat, audio });
  }

  return {
    lesson: { ...lesson, beats },
    created,
    async prune() {
      for (const name of await readdir(folder)) {
        if (CLIP_FILE.test(name) && !used.has(name)) await rm(path.join(folder, name));
      }
    },
  };
}
