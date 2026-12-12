import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { publishDraft, readDraft, runDraft, type AgentDeps, type AgentEvent } from "./agent";

const reply = JSON.stringify({
  title: "Loops",
  files: [{ path: "index.js", content: "" }],
  steps: [
    { kind: "say", text: "word ".repeat(400).trim() },
    {
      kind: "challenge",
      prompt: "p",
      solution: [{ path: "index.js", content: "x" }],
      tests: [{ description: "d", assert: "true" }],
    },
    { kind: "say", text: "You learned loops. Next, functions." },
  ],
});

let root: string;
let events: AgentEvent[];
const deps = (change: Partial<AgentDeps> = {}): AgentDeps => ({
  root,
  session: vi.fn(async () => reply),
  verify: async () => [],
  engine: () => {
    throw new Error("no voice");
  },
  emit: (event) => events.push(event),
  ...change,
});

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "studio-"));
  events = [];
});
afterEach(() => rm(root, { recursive: true, force: true }));

describe("runDraft", () => {
  test("saves a draft, and says why it is silent", async () => {
    await runDraft({ message: "For loops" }, deps());
    expect((await readDraft(root, "draft-for-loops")).title).toBe("Loops");
    expect(events.at(-1)).toMatchObject({ type: "draft", id: "draft-for-loops", voiced: false });
    expect(JSON.stringify(events)).toContain("no voice");
  });

  test("sends what the browser found back to the model", async () => {
    const session = vi.fn(async (message: string) => (void message, reply));
    const verify = vi.fn().mockResolvedValueOnce(["run 1: broken"]).mockResolvedValue([]);
    await runDraft({ message: "For loops" }, deps({ session, verify }));
    expect(session).toHaveBeenCalledTimes(2);
    expect(session.mock.calls[1][0]).toContain("run 1: broken");
  });

  test("revises an existing draft under the same id", async () => {
    await runDraft({ message: "For loops" }, deps());
    const session = vi.fn(async (message: string) => (void message, reply));
    await runDraft({ message: "Shorter intro", draftId: "draft-for-loops" }, deps({ session }));
    expect(session.mock.calls[0][0]).toContain("Change it like this: Shorter intro");
    expect(session.mock.calls[0][0]).toContain('"title":"Loops"');
    expect(await readdir(path.join(root, "content", "drafts"))).toHaveLength(1);
  });

  test.each(["", "   ", "???"])("rejects the message %j", async (message) => {
    await expect(runDraft({ message }, deps())).rejects.toThrow();
  });
});

describe("publishDraft", () => {
  beforeEach(() => runDraft({ message: "For loops" }, deps()));

  test("copies the lesson and its audio, and does not overwrite by itself", async () => {
    const file = path.join(root, "content", "drafts", "draft-for-loops.json");
    const draft = JSON.parse(await readFile(file, "utf8"));
    draft.steps[0].audio = { src: "audio/draft-for-loops/say-0-aaaaaaaa.wav", durationMs: 200000 };
    await writeFile(file, JSON.stringify(draft));
    await mkdir(path.join(root, "public", "audio", "draft-for-loops"), { recursive: true });
    await writeFile(path.join(root, "public", "audio", "draft-for-loops", "say-0-aaaaaaaa.wav"), "");

    expect(await publishDraft(root, "draft-for-loops")).toBe("for-loops");
    const lesson = await readFile(path.join(root, "content", "lessons", "for-loops.json"), "utf8");
    expect(lesson).toContain('"audio/for-loops/say-0-aaaaaaaa.wav"');
    expect(await readdir(path.join(root, "public", "audio", "for-loops"))).toHaveLength(1);

    await expect(publishDraft(root, "draft-for-loops")).rejects.toThrow("already published");
    await expect(publishDraft(root, "draft-for-loops", true)).resolves.toBe("for-loops");
  });

  test.each(["for-loops", "draft-../x", "draft-"])("refuses the id %j", async (id) => {
    await expect(publishDraft(root, id)).rejects.toThrow("Not a draft id");
  });
});

describe("course plans", () => {
  test("a planned lesson gets its own id and the plan's brief", async () => {
    const session = vi.fn(async (message: string) => (void message, reply));
    await runDraft(
      { message: "T", lessonId: "js-loops", brief: "BRIEF TEXT", level: "intermediate" },
      deps({ session }),
    );
    expect(session.mock.calls[0][0]).toContain("BRIEF TEXT");
    expect(session.mock.calls[0][0]).toContain("Level: intermediate");
    expect((await readDraft(root, "draft-js-loops")).title).toBe("Loops");
  });

  test("courseStatus tells published from draft", async () => {
    const { courseStatus } = await import("./agent");
    await runDraft({ message: "T", lessonId: "js-loops" }, deps());
    await mkdir(path.join(root, "content", "lessons"), { recursive: true });
    await writeFile(path.join(root, "content", "lessons", "js-if.json"), "{}");
    const lesson = (id: string) => ({ id, title: id, level: "beginner" as const, language: "javascript" as const, summary: "s", durationSec: 150 });
    const course = { id: "c", title: "c", description: "d", modules: [{ id: "m", title: "m", kind: "project" as const, lessons: [lesson("js-loops"), lesson("js-if"), lesson("js-x")] }] };
    expect(await courseStatus(root, course)).toEqual({ "js-loops": "draft", "js-if": "published" });
  });
});
