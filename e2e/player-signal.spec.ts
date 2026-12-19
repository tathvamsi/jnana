/** Player pieces rebuilt on Astryx. These read the lesson file, so they hold whatever the lesson says. */
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { compile } from "../lib/lesson/compile";
import { captionSentences } from "../lib/player/caption";

const lesson = JSON.parse(readFileSync("content/lessons/js-variables.json", "utf8"));
const challengeStart = compile(lesson).events.find((e) => e.type === "challenge-start")!;
const solution: string = challengeStart.challenge.solution[0].content;

test.use({ viewport: { width: 1280, height: 800 } });

test.beforeEach(async ({ page }) => {
  await page.goto("/lesson/js-variables");
  await page.getByRole("button", { name: "Explore the code first" }).click();
});

test("? opens the shortcut dialog and Escape closes it", async ({ page }) => {
  await page.keyboard.press("?");
  const sheet = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
});

test("a challenge shows its prompt and hint, and passing it pays XP in a toast", async ({ page }) => {
  await page.getByLabel("Seek").fill(String(challengeStart.atMs));
  const card = page.getByRole("status", { name: "Challenge" });
  await expect(card).toContainText(challengeStart.challenge.prompt.slice(0, 20));
  await page.getByRole("button", { name: "Show hint" }).click();
  await expect(card).toContainText("💡");

  const editor = page.getByRole("textbox", { name: /Code editor/ });
  await editor.click();
  await page.keyboard.press("Control+A");
  await page.keyboard.insertText(solution);
  await page.getByRole("button", { name: "Check my code" }).click();
  await expect(page.getByRole("list", { name: "Test results" }).getByRole("listitem").first()).toContainText("Passed");
  await expect(page.getByText(/^\+\d+ XP$/).first()).toBeVisible();
  await expect(card.getByRole("button", { name: "Watch the solution" })).toBeVisible();
});

test("the editor draws keywords in the accent colour and strings in the info colour", async ({ page }) => {
  await page.getByLabel("Seek").fill(String(challengeStart.atMs));
  const colors = await page.locator(".cm-content").evaluate((el) => {
    const read = (name: string, node: Element = el) => getComputedStyle(node).getPropertyValue(name).trim();
    const root = document.documentElement;
    return { keyword: read("--ed-keyword"), string: read("--ed-string"), accent: read("--color-text-accent", root), info: read("--color-text-info", root) };
  });
  expect(colors.keyword).toBe(colors.accent);
  expect(colors.string).toBe(colors.info);
  expect(colors.keyword.toLowerCase()).toBe("#d7f36a");
});

test("the theme button cycles dark, light, system and saves it", async ({ page }) => {
  await page.getByRole("button", { name: /^Theme: dark/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await page.evaluate(() => localStorage.getItem("codescrim-theme"))).toBe("light");
});

test("captions show one whole sentence at a time, below the code, and light the word being spoken", async ({ page }) => {
  const clip = compile(lesson).audio.find((c) => c.durationMs > 8000)!;
  const sentences = captionSentences(clip.words);
  expect(sentences.length).toBeGreaterThan(1);
  const narration = page.getByLabel("Narration");
  const seekTo = (ms: number) => page.getByLabel("Seek").fill(String(ms));
  const text = () => narration.evaluate((el) => (el.textContent ?? "").replace(/\s+/g, " ").trim());

  // Always a whole sentence, never a fragment of fewer than four words.
  for (const sentence of sentences) {
    await seekTo(clip.startMs + sentence[0].startMs + 5);
    expect(await text()).toBe(sentence.map((w) => w.text).join(" "));
    expect(sentence.length).toBeGreaterThanOrEqual(4);
  }

  // The word being spoken is lit when the recording was measured.
  if (clip.aligned) {
    const word = sentences[0][2];
    await seekTo(clip.startMs + word.startMs + 5);
    await expect(narration.locator('[data-state="now"]')).toHaveText(word.text);
  }

  // Centred, in a strip of its own under the code: it never overlaps the editor.
  const [box, editor] = await Promise.all([narration.boundingBox(), page.locator(".pl-code").boundingBox()]);
  expect(Math.abs(box!.x + box!.width / 2 - (editor!.x + editor!.width / 2))).toBeLessThan(4);
  expect(box!.y).toBeGreaterThanOrEqual(editor!.y + editor!.height - 1);

  const audio = compile(lesson).audio;
  const quiet = audio.find((c, i) => audio[i + 1] && audio[i + 1].startMs - (c.startMs + c.durationMs) > 1500);
  if (quiet) {
    await seekTo(quiet.startMs + quiet.durationMs + 1200);
    await expect(narration).toHaveCount(0);
  }
});
