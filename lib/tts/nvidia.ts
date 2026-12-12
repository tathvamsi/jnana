/**
 * NVIDIA's hosted Magpie TTS (https://build.nvidia.com/nvidia/magpie-tts-multilingual),
 * reached through scripts/nvidia-tts.py and the Riva client. The text leaves this
 * computer, so the key is needed and the voice is not local.
 */
import { spawn } from "node:child_process";
import path from "node:path";
import type { TtsEngine, TtsOptions } from "./engine";

export const DEFAULT_VOICE = "Magpie-Multilingual.EN-US.Sofia";
/** The hosted function for Magpie TTS Multilingual. */
export const FUNCTION_ID = "877104f7-e885-42b9-8de8-f6e4c6303969";

export function nvidiaEngine({ voice, env, root }: TtsOptions): TtsEngine {
  const key = env.NVIDIA_API_KEY || env.LLM_API_KEY;
  if (!key) throw new Error("Set NVIDIA_API_KEY in .env to use NVIDIA voices.");
  const name = voice || env.NVIDIA_TTS_VOICE || DEFAULT_VOICE;
  const locale = name.split(".")[1] || "EN-US";
  const [localeLanguage = "EN", localeRegion = "US"] = locale.split("-");
  const language = env.NVIDIA_TTS_LANGUAGE || `${localeLanguage.toLowerCase()}-${localeRegion.toUpperCase()}`;
  const functionId = env.NVIDIA_TTS_FUNCTION_ID || FUNCTION_ID;
  // Any Python with nvidia-riva-client installed.
  const python = env.NVIDIA_TTS_PYTHON || "python3";
  const script = path.join(root, "scripts", "nvidia-tts.py");

  return {
    id: `nvidia:${name}:${language}`,
    synthesize: (text) =>
      new Promise((resolve, reject) => {
        const child = spawn(python, [script, name, functionId, language], {
          stdio: ["pipe", "pipe", "pipe"],
          // Only the key it needs, in the environment and not in the arguments.
          env: { ...env, NVIDIA_API_KEY: key } as unknown as NodeJS.ProcessEnv,
        });
        const audio: Buffer[] = [];
        let errors = "";
        child.stdout.on("data", (chunk: Buffer) => audio.push(chunk));
        child.stderr.on("data", (chunk) => (errors = (errors + chunk).slice(-2000)));
        child.on("error", (error) =>
          reject(new Error(`Could not start "${python}": ${error.message}. Set NVIDIA_TTS_PYTHON.`)),
        );
        child.on("close", (code) =>
          code === 0
            ? resolve(Buffer.concat(audio))
            : reject(new Error(`NVIDIA voice failed (${code}): ${errors.trim().slice(-1200)}`)),
        );
        child.stdin.on("error", () => {});
        child.stdin.end(text.replace(/\s+/g, " "));
      }),
  };
}
