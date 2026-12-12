import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { createEngine } from "./engine";

let folder: string;
afterEach(() => folder && rm(folder, { recursive: true, force: true }));

async function setup() {
  folder = await mkdtemp(path.join(tmpdir(), "kokoro-"));
  await mkdir(path.join(folder, "models"));
  await writeFile(path.join(folder, "models", "kokoro-v1.0.int8.onnx"), "");
  await writeFile(path.join(folder, "models", "voices-v1.0.bin"), "");
  const fake = path.join(folder, "python");
  // Stands in for Python: prints the arguments it was given after the script path.
  await writeFile(fake, '#!/bin/sh\nif [ "$FAIL" = 1 ]; then echo "boom" >&2; exit 3; fi\nprintf "%s|%s|%s|%s" "$4" "$5" "$6" "$(basename "$2")"\n');
  await chmod(fake, 0o755);
  return (env: Record<string, string> = {}, voice?: string) =>
    createEngine("kokoro", { env: { KOKORO_DIR: path.join(folder, "models"), KOKORO_PYTHON: fake, ...env }, root: folder, voice });
}

describe("kokoro engine", () => {
  test("says where the model files should be when they are missing", () => {
    expect(() => createEngine("kokoro", { env: { KOKORO_DIR: "/nowhere" }, root: "." })).toThrow("Missing /nowhere");
  });

  test("names voice and speed, so changing either re-voices the lesson", async () => {
    const make = await setup();
    expect(make().id).toBe("kokoro:af_heart:0.95:kokoro-v1.0.int8.onnx");
    expect(make({ KOKORO_SPEED: "1" }).id).not.toBe(make().id);
    expect(make({}, "am_michael").id).not.toBe(make().id);
  });

  test("passes voice, speed and an accent that matches the voice, and reports a failure", async () => {
    const make = await setup();
    expect((await make().synthesize("hi")).toString()).toBe("af_heart|0.95|en-us|kokoro-v1.0.int8.onnx");
    expect((await make({}, "bf_emma").synthesize("hi")).toString()).toBe("bf_emma|0.95|en-gb|kokoro-v1.0.int8.onnx");
    await expect(make({ FAIL: "1" }).synthesize("hi")).rejects.toThrow("failed (3): boom");
  });
});
