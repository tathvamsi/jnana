/** npx tsx scripts/voice-lesson.ts js-variables */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { loadEnv } from "../lib/env";
import { compile } from "../lib/lesson/compile";
import { parseLesson } from "../lib/lesson/legacy";
import { whisperAligner } from "../lib/tts/align";
import { createEngine } from "../lib/tts/engine";
import { voiceLesson } from "../lib/tts/voice";

const USAGE = `Usage: npx tsx scripts/voice-lesson.ts <lesson id or .json file> [options]
  --engine  piper (default) or nvidia (hosted, needs NVIDIA_API_KEY)
  --voice   Piper voice model (.onnx), or an NVIDIA voice name
  --speaker name or number, for voices with several speakers (default ksp)
  --force   make every clip again
  --no-align  skip the word timing (captions then estimate it)`;

async function main() {
  const root = path.join(import.meta.dirname, "..");
  loadEnv(root);

  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      engine: { type: "string" },
      voice: { type: "string" },
      speaker: { type: "string" },
      force: { type: "boolean", default: false },
      "no-align": { type: "boolean", default: false },
      help: { type: "boolean", default: false },
    },
  });
  if (values.help) return console.log(USAGE);
  const [name] = positionals;
  if (positionals.length !== 1) throw new Error(USAGE);

  const file = name.endsWith(".json")
    ? path.resolve(name)
    : path.join(root, "content", "lessons", `${name}.json`);
  if (!existsSync(file)) throw new Error(`No lesson at ${file}`);
  const lesson = parseLesson(JSON.parse(readFileSync(file, "utf8")));

  const engine = createEngine(values.engine || process.env.TTS_ENGINE || "piper", {
    voice: values.voice,
    speaker: values.speaker,
    env: process.env,
    root,
  });
  const voiced = await voiceLesson(lesson, engine, path.join(root, "public"), {
    force: values.force,
    align: values["no-align"] ? undefined : whisperAligner(process.env, root),
  });
  writeFileSync(file, `${JSON.stringify(voiced.lesson, null, 2)}\n`);
  await voiced.prune();

  const clips = voiced.lesson.beats.length;
  const seconds = Math.round(compile(voiced.lesson).durationMs / 1000);
  console.log(`${clips} clips (${voiced.created} new). The lesson now lasts ${seconds} seconds.`);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
