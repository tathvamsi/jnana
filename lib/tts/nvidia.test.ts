import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { createEngine } from "./engine";

let folder: string;
afterEach(() => folder && rm(folder, { recursive: true, force: true }));

describe("nvidia engine", () => {
  test("needs a key", () => {
    expect(() => createEngine("nvidia", { env: {}, root: "." })).toThrow("NVIDIA_API_KEY");
  });

  test("names the voice, so changing it re-voices the lesson", () => {
    const id = (voice?: string) => createEngine("nvidia", { env: { NVIDIA_API_KEY: "k" }, root: ".", voice }).id;
    expect(id()).toBe("nvidia:Magpie-Multilingual.EN-US.Sofia:en-US");
    expect(id("Magpie-Multilingual.EN-US.Leo")).not.toBe(id());
  });

  test("gets the key by environment, the audio from the program, and reports a failure", async () => {
    folder = await mkdtemp(path.join(tmpdir(), "nv-"));
    const fake = path.join(folder, "python");
    // Stands in for Python: prints the key it was given, then the arguments.
    await writeFile(fake, '#!/bin/sh\nif [ "$FAIL" = 1 ]; then echo "boom" >&2; exit 3; fi\nprintf "%s|%s|%s|%s" "$NVIDIA_API_KEY" "$2" "$3" "$4"\n');
    await chmod(fake, 0o755);
    const make = (env: Record<string, string>) =>
      createEngine("nvidia", { env: { NVIDIA_API_KEY: "secret", NVIDIA_TTS_PYTHON: fake, ...env }, root: "." });

    expect((await make({}).synthesize("hi")).toString()).toBe(
      "secret|Magpie-Multilingual.EN-US.Sofia|877104f7-e885-42b9-8de8-f6e4c6303969|en-US",
    );
    await expect(make({ FAIL: "1" }).synthesize("hi")).rejects.toThrow("failed (3): boom");
  });
});
