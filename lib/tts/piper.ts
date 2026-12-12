/** Piper (https://github.com/OHF-Voice/piper1-gpl), run as a local program. */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { TtsEngine, TtsOptions } from "./engine";

export const DEFAULT_VOICE = "voices/en_US-arctic-medium.onnx";
/** A male Indian English speaker. Used when the voice has a speaker of this name. */
export const DEFAULT_SPEAKER = "ksp";

/** Above 1 is slower than the voice's normal speed, which suits teaching. */
const LENGTH_SCALE = "1.15";
const SENTENCE_SILENCE = "0.2";

/** The speakers listed in the config file beside a model, if there is one. */
function speakersOf(model: string): Record<string, number> {
  try {
    return JSON.parse(readFileSync(`${model}.json`, "utf8")).speaker_id_map ?? {};
  } catch {
    return {};
  }
}

/** Piper arguments for a speaker given by name or number. */
function speakerArgs(model: string, wanted?: string): string[] {
  const speakers = speakersOf(model);
  const name = wanted || (Object.hasOwn(speakers, DEFAULT_SPEAKER) ? DEFAULT_SPEAKER : "");
  if (!name) return [];
  const id = Object.hasOwn(speakers, name) ? speakers[name] : /^\d+$/.test(name) ? Number(name) : null;
  if (id === null) {
    const known = Object.keys(speakers).join(", ") || "none by name";
    throw new Error(`The voice has no speaker "${name}". It has: ${known}.`);
  }
  return ["--speaker", String(id)];
}

export function piperEngine({ voice, speaker, env, root }: TtsOptions): TtsEngine {
  const model = path.resolve(root, voice || env.PIPER_VOICE || DEFAULT_VOICE);
  const program = env.PIPER_BIN || "piper";
  if (!existsSync(model)) {
    throw new Error(`No voice model at ${model}. See "Narration audio" in the README.`);
  }

  const settings = [
    ...speakerArgs(model, speaker || env.PIPER_SPEAKER),
    "--length-scale",
    env.PIPER_LENGTH_SCALE || LENGTH_SCALE,
    "--sentence-silence",
    SENTENCE_SILENCE,
  ];

  return {
    id: `piper:${path.basename(model)}:${settings.join(" ")}`,
    async synthesize(text) {
      const folder = await mkdtemp(path.join(tmpdir(), "piper-"));
      const file = path.join(folder, "clip.wav");
      try {
        // The text goes to standard input, so it is never read as an option.
        // One line, because Piper treats each line as a separate utterance.
        await run(program, ["-m", model, "-f", file, ...settings], text.replace(/\s+/g, " "));
        return await readFile(file);
      } finally {
        await rm(folder, { recursive: true, force: true });
      }
    },
  };
}

function run(program: string, args: string[], input: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { stdio: ["pipe", "ignore", "pipe"] });
    let errors = "";
    child.stderr.on("data", (chunk) => (errors = (errors + chunk).slice(-2000)));
    child.on("error", (error) =>
      reject(new Error(`Could not start "${program}": ${error.message}. Set PIPER_BIN to its path.`)),
    );
    child.on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`Piper failed (${code}): ${errors.trim()}`)),
    );
    // A program that exits early closes the pipe. The exit code reports that.
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}
