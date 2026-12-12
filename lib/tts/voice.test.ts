import { chmod, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { compile } from "../lesson/compile";
import { lessonScriptSchema } from "../lesson/script";
import { createEngine, type TtsEngine } from "./engine";
import { voiceLesson } from "./voice";
import { wavDurationMs } from "./wav";

/** A silent mono 16-bit WAV. */
function wav(ms: number, rate = 8000) {
  const data = Math.round((ms / 1000) * rate) * 2;
  const buffer = Buffer.alloc(44 + data);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + data, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(data, 40);
  return buffer;
}

const lesson = (...texts: string[]) =>
  lessonScriptSchema.parse({
    id: "t",
    title: "t",
    topic: "t",
    level: "beginner",
    language: "javascript",
    files: [{ path: "index.js", content: "" }],
    steps: [...texts.map((text) => ({ kind: "say", text })), { kind: "run" }],
  });

/** Each clip lasts 100 ms per character. */
const fake: TtsEngine & { calls: string[] } = {
  id: "fake",
  calls: [],
  async synthesize(text) {
    this.calls.push(text);
    return wav(text.length * 100);
  },
};

let folder: string;
beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "voice-"));
  fake.calls = [];
});
afterEach(() => rm(folder, { recursive: true, force: true }));

const clips = () => readdir(path.join(folder, "audio", "t"));

describe("wavDurationMs", () => {
  test("measures the audio", () => {
    expect(wavDurationMs(wav(1234))).toBe(1234);
  });

  test("copes with a data size that is too large", () => {
    const streamed = wav(500);
    streamed.writeUInt32LE(0xffffffff, 40);
    expect(wavDurationMs(streamed)).toBe(500);
  });

  test.each([Buffer.from("nope"), wav(0)])("rejects a file without audio", (bad) => {
    expect(() => wavDurationMs(bad)).toThrow();
  });
});

describe("voiceLesson", () => {
  test("writes a clip per say step, and compile uses the real timings", async () => {
    const { lesson: voiced } = await voiceLesson(lesson("one", "three"), fake, folder);
    expect(await clips()).toHaveLength(2);
    const { audio } = compile(voiced);
    expect(audio.map((c) => c.durationMs)).toEqual([300, 500]);
    expect(audio[0].src).toMatch(/^audio\/t\/say-0-[0-9a-f]{8}\.wav$/);
    expect(lessonScriptSchema.safeParse(voiced).success).toBe(true);
  });

  test("reuses unchanged clips and prunes only its own old ones", async () => {
    await voiceLesson(lesson("one", "two"), fake, folder);
    await writeFile(path.join(folder, "audio", "t", "mine.wav"), "keep");
    const again = await voiceLesson(lesson("one", "changed"), fake, folder);
    expect(again.created).toBe(1);
    await again.prune();
    expect(fake.calls).toEqual(["one", "two", "changed"]);
    expect(await clips()).toHaveLength(3);
    expect(await clips()).toContain("mine.wav");
  });

  test("keeps no file when the engine returns bad audio", async () => {
    const broken = { id: "broken", synthesize: async () => Buffer.from("oops") };
    await expect(voiceLesson(lesson("one"), broken, folder)).rejects.toThrow("WAV");
    expect(await clips()).toEqual([]);
  });
});

describe("piper engine", () => {
  async function engine(script: string) {
    const program = path.join(folder, "piper");
    await writeFile(program, `#!/bin/sh\n${script}\n`);
    await chmod(program, 0o755);
    await writeFile(path.join(folder, "v.onnx"), "");
    return createEngine("piper", { voice: "v.onnx", env: { PIPER_BIN: program }, root: folder });
  }

  test("sends the text on standard input and returns the file", async () => {
    // Arguments: -m model -f file
    const piper = await engine('cat > "$4"');
    expect(String(await piper.synthesize("--help\nme"))).toBe("--help me");
    expect(piper.id).toContain("piper:v.onnx");
  });

  test("passes the speaker, by default the Indian English one", async () => {
    await writeFile(path.join(folder, "v.onnx.json"), '{"speaker_id_map":{"slt":2,"ksp":3}}');
    await engine("exit 0");
    const make = (speaker?: string) =>
      createEngine("piper", { voice: "v.onnx", speaker, env: {}, root: folder }).id;
    expect(make()).toContain("--speaker 3");
    expect(make("slt")).toContain("--speaker 2");
    expect(() => make("nobody")).toThrow("slt, ksp");
  });

  test("reports why Piper failed", async () => {
    const piper = await engine("echo bad voice >&2; exit 3");
    await expect(piper.synthesize("hi")).rejects.toThrow("bad voice");
  });

  test("rejects a missing voice and an unknown engine", () => {
    const options = { env: {}, root: folder };
    expect(() => createEngine("piper", options)).toThrow("No voice model");
    expect(() => createEngine("toString", options)).toThrow("Unknown TTS engine");
  });
});
