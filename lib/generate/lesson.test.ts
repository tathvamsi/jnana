import { describe, expect, test } from "vitest";
import { checkReply, generateLesson, MAX_RETRIES, slugify, systemPrompt } from "./lesson";

const request = { topic: "For loops!", level: "beginner", language: "javascript" } as const;

const challenge = {
  kind: "challenge",
  prompt: "Print hi.",
  solution: [{ path: "index.js", content: 'console.log("hi");\n' }],
  tests: [{ description: "hi is printed", assert: 'logs.includes("hi")' }],
};
const talk = { kind: "say", text: "word ".repeat(400).trim() };
const wrapUp = { kind: "say", text: "You learned loops. Next, functions." };
const good = {
  title: "Loops",
  files: [{ path: "index.js", content: "" }],
  steps: [talk, challenge, wrapUp],
};

const scripted = (...replies: unknown[]) => {
  const sent: string[] = [];
  const session = async (message: string) => {
    sent.push(message);
    const reply = replies[Math.min(sent.length, replies.length) - 1];
    return typeof reply === "string" ? reply : JSON.stringify(reply);
  };
  return { session, sent };
};

describe("checkReply", () => {
  test("takes id, topic, level and language from the request", () => {
    const reply = "Here:\n```json\n" + JSON.stringify({ ...good, id: "x", level: "advanced" }) + "\n```";
    const checked = checkReply(reply, request);
    expect(checked).toMatchObject({ ok: true, lesson: { id: "for-loops", ...request } });
  });

  test.each([
    ["text that is not JSON", "sorry", "not valid JSON"],
    ["a schema error", { ...good, files: [] }, "files"],
    ["no challenge", { ...good, steps: [talk, wrapUp] }, "exactly one challenge"],
    ["no wrap-up", { ...good, steps: [talk, challenge] }, "what was learned"],
    ["an early challenge", { ...good, steps: [challenge, talk] }, "90%"],
    ["a lesson that is too short", { ...good, steps: [challenge, wrapUp] }, "must last"],
    ["a lesson that is too long", { ...good, steps: [talk, talk, challenge, wrapUp] }, "must last"],
  ])("rejects %s", (_name, reply, message) => {
    const checked = checkReply(typeof reply === "string" ? reply : JSON.stringify(reply), request);
    expect(checked.ok).toBe(false);
    if (!checked.ok) expect(checked.errors.join()).toContain(message);
  });
});

describe("generateLesson", () => {
  test("sends the errors back and accepts a corrected reply", async () => {
    const { session, sent } = scripted({ ...good, files: [] }, good);
    await expect(generateLesson(request, session)).resolves.toMatchObject({ title: "Loops" });
    expect(sent).toHaveLength(2);
    expect(sent[1]).toContain("- files:");
  });

  test("gives up after three retries", async () => {
    const { session, sent } = scripted("no");
    await expect(generateLesson(request, session)).rejects.toThrow("4 attempts");
    expect(sent).toHaveLength(MAX_RETRIES + 1);
  });
});

test("makes a file-safe slug", () => {
  expect(slugify("  ../JavaScript for loops?! ")).toBe("javascript-for-loops");
});

test("the system prompt ends with the lesson schema", () => {
  const schema = JSON.parse(systemPrompt("guide").split("\n\n")[1]);
  expect(Object.keys(schema.properties)).toContain("steps");
});
