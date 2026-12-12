import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { compile } from "../lib/lesson/compile";

const lesson = JSON.parse(readFileSync("content/lessons/js-variables.json", "utf8"));
const { events } = compile(lesson);
const runs = events.filter((e) => e.type === "run");
const challengeAt = events.find((e) => e.type === "challenge-start")!.atMs;

// The example lesson has no audio files, so these run on the silent timer.
const editor = (page: Page) => page.getByRole("textbox", { name: /Code editor/ });
const consoleLines = (page: Page) => page.getByRole("list", { name: "Console" });

test.beforeEach(async ({ page }) => {
  await page.goto("/lesson/js-variables");
  await page.getByRole("button", { name: "Explore the code first" }).click();
});

test("shows the editor before playing", async ({ page }) => {
  await expect(editor(page)).toHaveAttribute("aria-label", "Code editor, index.js");
  await expect(editor(page)).not.toHaveAttribute("aria-readonly", "true");
});

test("plays the teacher's typing and run", async ({ page }) => {
  await page.getByLabel("Speed").selectOption("2");
  // Starts shortly before the typing that leads up to the first run.
  await page.getByLabel("Seek").fill(String(runs[0].atMs - 8000));
  await page.getByRole("button", { name: "Play" }).click();
  await expect(editor(page)).toHaveAttribute("aria-readonly", "true");
  await expect(editor(page)).toContainText('let pet = "cat";', { timeout: 20_000 });
  await expect(consoleLines(page)).toHaveText("cat", { timeout: 20_000 });
});

test("shows the output once playback is past a run step", async ({ page }) => {
  await expect(consoleLines(page)).toBeHidden();
  await page.getByLabel("Seek").fill(String(runs[0].atMs + 1));
  await expect(consoleLines(page)).toHaveText("cat");
  await page.getByLabel("Seek").fill(String(runs[1].atMs + 1));
  await expect(consoleLines(page)).toHaveText("dog");
});

test("runs with Ctrl+Enter and shows warnings and errors", async ({ page }) => {
  await editor(page).click();
  await page.keyboard.insertText('console.warn("careful"); missing();');
  await page.keyboard.press("Control+Enter");
  await expect(consoleLines(page)).toContainText("careful");
  await expect(consoleLines(page)).toContainText("missing is not defined");
  await expect(editor(page).locator(".cm-line")).toHaveCount(1);
});

test("keeps learner edits apart from the teacher's code", async ({ page }) => {
  await editor(page).click();
  await page.keyboard.type("console.log(42)");
  await page.getByRole("button", { name: "Run" }).click();
  await expect(consoleLines(page)).toHaveText("42");

  await page.getByRole("button", { name: "Play" }).click();
  await expect(editor(page)).not.toContainText("42");
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(editor(page)).toContainText("console.log(42)");

  await page.getByLabel("Show my version").uncheck();
  await expect(editor(page)).not.toContainText("42");

  await page.reload();
  await page.getByRole("button", { name: "Explore the code first" }).click();
  await expect(editor(page)).toContainText("console.log(42)");
  await page.getByRole("button", { name: "Reset to teacher's code" }).click();
  await expect(editor(page)).not.toContainText("42");
  await expect(page.getByLabel("Show my version")).toBeDisabled();
});

test("pauses at the challenge and shows its prompt", async ({ page }) => {
  const seek = page.getByLabel("Seek");
  await seek.fill(String(challengeAt - 500));
  await page.getByRole("button", { name: "Play" }).click();
  await expect(page.getByRole("status", { name: "Challenge" })).toContainText("variable called color");
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
  await expect(editor(page)).toContainText('let pet = "dog";');

  await seek.fill("0");
  await expect(page.getByRole("status", { name: "Challenge" })).toBeHidden();
  await page.getByRole("button", { name: "Go to challenge 1" }).click();
  await expect(page.getByRole("status", { name: "Challenge" })).toBeVisible();
});

const solution = 'let color = "green";\nconsole.log(color);\n';

async function atChallenge(page: Page) {
  await page.getByLabel("Seek").fill(String(challengeAt));
}

async function submit(page: Page, code: string) {
  await editor(page).click();
  await page.keyboard.press("Control+End");
  await page.keyboard.insertText(code);
  await page.getByRole("button", { name: "Check my code" }).click();
}

const results = (page: Page) => page.getByRole("list", { name: "Test results" });

test("checks a challenge and remembers that it was passed", async ({ page }) => {
  await atChallenge(page);
  await submit(page, solution);
  await expect(results(page).getByRole("listitem")).toHaveText([/Passed/, /Passed/]);
  // Continuing leads into the wrap-up.
  await page.getByRole("button", { name: "Watch the solution" }).click();
  await expect(page.getByRole("status", { name: "Challenge" })).toBeHidden();
  await expect(page.getByLabel("Narration")).toContainText("Here is what you learned");

  await page.reload();
  await atChallenge(page);
  await expect(page.getByRole("status", { name: "Challenge" })).toContainText("Completed");
});

test("says what is wrong with a failing attempt", async ({ page }) => {
  await atChallenge(page);
  await submit(page, "console.log(colour);");
  await expect(results(page).getByRole("listitem")).toHaveText([/Not yet/, /Not yet/]);
  await expect(page.getByRole("status", { name: "Challenge" })).toContainText('Nothing called "colour"');
  await expect(page.getByRole("status", { name: "Challenge" })).not.toContainText("Completed");
});

test("gives up on code that never finishes", async ({ page }) => {
  await atChallenge(page);
  await submit(page, "while (true) {}");
  await expect(page.getByRole("status", { name: "Challenge" })).toContainText("took too long", { timeout: 15_000 });
});

test("space plays and pauses, and the arrows skip ten seconds", async ({ page }) => {
  const seek = page.getByLabel("Seek");
  const play = page.getByRole("button", { name: "Play", exact: true });
  const pause = page.getByRole("button", { name: "Pause" });
  await expect(editor(page)).toBeVisible();

  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(seek).toHaveValue("20000");
  await page.keyboard.press("ArrowLeft");
  await expect(seek).toHaveValue("10000");

  await page.keyboard.press("Space");
  await expect(pause).toBeVisible();
  await page.keyboard.press("Space");
  await expect(play).toBeVisible();

  // A clicked button must not swallow the next space.
  await page.getByRole("button", { name: "Forward 10 seconds" }).click();
  await page.keyboard.press("Space");
  await expect(pause).toBeVisible();

  // Space pauses from inside the read-only editor, and does not type there next.
  await editor(page).click();
  await page.keyboard.press("Space");
  await expect(play).toBeVisible();
  await page.keyboard.press("Space");
  await expect(pause).toBeVisible();
});

test("space and the arrows still work for typing", async ({ page }) => {
  await editor(page).click();
  await page.keyboard.type("a b");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.type("c");
  await expect(editor(page)).toContainText("a cb");
  await expect(page.getByLabel("Seek")).toHaveValue("0");
});

test("unknown lessons are a 404", async ({ page }) => {
  await page.goto("/lesson/nope");
  await expect(page.getByText("This page could not be found")).toBeVisible();
});
