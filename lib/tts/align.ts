/**
 * Forced alignment: when each word of a narration is spoken, measured from the recording.
 * Runs scripts/align-words.py (faster-whisper, the engine under WhisperX) on this computer.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

export interface AlignedWord {
  w: string;
  startMs: number;
  endMs: number;
}

export type Aligner = (wavFile: string, text: string) => Promise<AlignedWord[]>;

/** Words the recogniser could not find in the audio are given times between their neighbours, so this must stay high. */
export const MIN_MATCHED = 0.8;

export function whisperAligner(env: Record<string, string | undefined>, root: string): Aligner {
  // "jnana-kokoro" is the pre-rename cache folder, used while it is the one that exists.
  const share = path.join(env.HOME || "", ".local/share");
  const legacy = path.join(share, "jnana-kokoro");
  const folder = path.resolve(
    root,
    env.KOKORO_DIR ||
      (existsSync(path.join(share, "codescrim-kokoro")) || !existsSync(legacy)
        ? path.join(share, "codescrim-kokoro")
        : legacy),
  );
  const python = env.ALIGN_PYTHON || env.KOKORO_PYTHON || path.join(folder, ".venv/bin/python");
  const model = env.ALIGN_MODEL || "base.en";
  const script = path.join(root, "scripts", "align-words.py");
  return (wavFile, text) =>
    new Promise((resolve, reject) => {
      const child = spawn(python, [script, wavFile, model], { stdio: ["pipe", "pipe", "pipe"], env: env as unknown as NodeJS.ProcessEnv });
      let out = "";
      let errors = "";
      child.stdout.on("data", (c) => (out += c));
      child.stderr.on("data", (c) => (errors = (errors + c).slice(-2000)));
      child.on("error", (e) => reject(new Error(`Could not start "${python}": ${e.message}. Set ALIGN_PYTHON.`)));
      child.on("close", (code) => {
        if (code !== 0) return reject(new Error(`Alignment failed (${code}): ${errors.trim().slice(-800)}`));
        try {
          resolve(parseAlignment(out));
        } catch (e) {
          reject(e);
        }
      });
      child.stdin.on("error", () => {});
      child.stdin.end(text.replace(/\s+/g, " "));
    });
}

/** Reads the aligner's JSON. Rejects it when too few words were truly heard, as the times would be guesses. */
export function parseAlignment(json: string): AlignedWord[] {
  const data = JSON.parse(json) as { matched: number; total: number; words: AlignedWord[] };
  if (data.total > 0 && data.matched / data.total < MIN_MATCHED) {
    throw new Error(`Alignment heard only ${data.matched} of ${data.total} words.`);
  }
  let last = 0;
  return data.words.map((w) => {
    const startMs = Math.max(last, w.startMs);
    const endMs = Math.max(startMs, w.endMs);
    last = startMs;
    return { w: w.w, startMs, endMs };
  });
}
