/**
 * Kokoro (https://github.com/hexgrad/kokoro, Apache-2.0), an open voice model that runs on
 * this computer through scripts/kokoro-tts.py and kokoro-onnx. Nothing leaves the machine.
 * It is far more natural than Piper's small voices: it varies pitch and pace with the
 * punctuation, so questions rise and short sentences land.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import type { TtsEngine, TtsOptions } from "./engine";

/** A warm, clear US English voice. Others: am_michael, af_bella, bf_emma, bm_george. */
export const DEFAULT_VOICE = "af_heart";
/** 1 is the voice's own pace. A touch under it is easy to follow for someone learning. */
export const DEFAULT_SPEED = "0.95";

export function kokoroEngine({ voice, env, root }: TtsOptions): TtsEngine {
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
  const model = path.join(folder, env.KOKORO_MODEL || "kokoro-v1.0.int8.onnx");
  const voices = path.join(folder, "voices-v1.0.bin");
  // The Python that has kokoro-onnx installed.
  const python = env.KOKORO_PYTHON || path.join(folder, ".venv/bin/python");
  for (const file of [model, voices]) {
    if (!existsSync(file)) throw new Error(`Missing ${file}. See "Kokoro voices" in the README.`);
  }
  const name = voice || env.KOKORO_VOICE || DEFAULT_VOICE;
  const speed = env.KOKORO_SPEED || DEFAULT_SPEED;
  const language = env.KOKORO_LANGUAGE || (name.startsWith("b") ? "en-gb" : "en-us");
  const script = path.join(root, "scripts", "kokoro-tts.py");

  return {
    id: `kokoro:${name}:${speed}:${path.basename(model)}`,
    synthesize: (text) =>
      new Promise((resolve, reject) => {
        const child = spawn(python, [script, model, voices, name, speed, language], { stdio: ["pipe", "pipe", "pipe"], env: env as unknown as NodeJS.ProcessEnv });
        const audio: Buffer[] = [];
        let errors = "";
        child.stdout.on("data", (chunk: Buffer) => audio.push(chunk));
        child.stderr.on("data", (chunk) => (errors = (errors + chunk).slice(-2000)));
        child.on("error", (error) => reject(new Error(`Could not start "${python}": ${error.message}. Set KOKORO_PYTHON.`)));
        child.on("close", (code) =>
          code === 0 ? resolve(Buffer.concat(audio)) : reject(new Error(`Kokoro failed (${code}): ${errors.trim().slice(-1200)}`)),
        );
        child.stdin.on("error", () => {});
        child.stdin.end(text.replace(/\s+/g, " "));
      }),
  };
}
