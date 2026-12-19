/**
 * Screenshots of the player: desktop and a 375x812 phone, in both themes, while
 * paused mid-lesson and at a challenge. Update them with
 *   npx playwright test e2e/player-visual.spec.ts --update-snapshots
 */
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { compile } from "../lib/lesson/compile";

const lesson = JSON.parse(readFileSync("content/lessons/js-variables.json", "utf8"));
const { events } = compile(lesson);
const challengeAt = events.find((e) => e.type === "challenge-start")!.atMs;
const secondRun = events.filter((e) => e.type === "run")[1].atMs;

const sizes = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 375, height: 812 },
} as const;

async function open(page: Page, theme: "dark" | "light", { splash = false } = {}) {
  await page.addInitScript((t) => {
    // Also runs in the sandboxed preview frame, which has no storage.
    if (window !== window.top) return;
    localStorage.setItem("codescrim-theme", t);
    // A fixed profile, so that the top bar never changes between runs.
    localStorage.setItem("codescrim:profile", JSON.stringify({ xp: 240, streak: 7, lastDay: new Date().toLocaleDateString("en-CA"), awarded: [] }));
  }, theme);
  await page.goto("/lesson/js-variables");
  await expect(page.getByRole("textbox", { name: /Code editor/ })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  if (!splash) await page.getByRole("button", { name: "Explore the code first" }).click();
}

const shot = async (page: Page, name: string) => {
  // A focus ring from filling the slider is not part of the design.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect(page).toHaveScreenshot(`${name}.png`, { animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.01 });
};

for (const [device, size] of Object.entries(sizes)) {
  for (const theme of ["dark", "light"] as const) {
    test.describe(`${device} ${theme}`, () => {
      test.use({ viewport: size, hasTouch: device === "mobile" });

      test("paused, with the teacher's code and a run", async ({ page }) => {
        await open(page, theme);
        await page.getByLabel("Seek").fill(String(secondRun + 1));
        await expect(page.getByRole("list", { name: "Console" })).toHaveText("dog");
        await shot(page, `${device}-${theme}-paused`);
      });

      test("lesson splash", async ({ page }) => {
        await open(page, theme, { splash: true });
        await expect(page.getByRole("region", { name: "Lesson start" })).toBeVisible();
        await shot(page, `${device}-${theme}-splash`);
      });

      test("at a challenge", async ({ page }) => {
        await open(page, theme);
        await page.getByLabel("Seek").fill(String(challengeAt));
        await expect(page.getByRole("status", { name: "Challenge" })).toContainText("variable called color");
        await shot(page, `${device}-${theme}-challenge`);
      });
    });
  }
}

test.describe("desktop behaviour", () => {
  test.use({ viewport: sizes.desktop });

  test("the panels collapse and resize", async ({ page }) => {
    await open(page, "dark");
    const side = page.getByRole("complementary", { name: "Files" });
    const before = (await side.boundingBox())!.width;
    await page.getByRole("button", { name: "Collapse file sidebar" }).click();
    expect((await side.boundingBox())!.width).toBeLessThan(before / 2);

    // The output dock is a thin bar until the code runs; it opens on the Console and can be collapsed.
    const dock = page.getByLabel("Output", { exact: true }).first();
    await expect(page.getByText("Output appears here when the code runs")).toBeVisible();
    await page.getByRole("tab", { name: /Console/ }).click();
    await page.getByRole("button", { name: "Collapse output" }).click();
    await expect(page.getByText("Output appears here when the code runs")).toBeVisible();
    await page.getByRole("button", { name: "Expand output" }).click();

    // Keyboard: the dock grows when its handle moves up.
    const handle = page.getByRole("separator", { name: "Resize output" });
    const height = Number(await handle.getAttribute("aria-valuenow"));
    await handle.focus();
    await page.keyboard.press("ArrowUp");
    await expect(handle).toHaveAttribute("aria-valuenow", String(height + 24));
    expect(await dock.boundingBox()).not.toBeNull();
  });

  test("shows the hint, and the shortcut sheet opens with ? and closes with Escape", async ({ page }) => {
    await open(page, "dark");
    await page.getByLabel("Seek").fill(String(challengeAt));
    await page.getByRole("button", { name: "Show hint" }).click();
    await expect(page.getByRole("status", { name: "Challenge" })).toContainText("Your code needs to pass");

    // Playwright sends the key as typed, so "?" is asked for directly.
    await page.keyboard.press("?");
    const sheet = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await expect(sheet).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
  });

  test("Ctrl+S saves, and passing a challenge pays XP once", async ({ page }) => {
    await open(page, "dark");
    const editor = page.getByRole("textbox", { name: /Code editor/ });
    await editor.click();
    await page.keyboard.type("// mine\n");
    await page.keyboard.press("Control+S");
    await expect(page.getByText("Saved in this browser")).toBeVisible();

    await page.getByLabel("Seek").fill(String(challengeAt));
    await editor.click();
    await page.keyboard.press("Control+End");
    await page.keyboard.insertText('let color = "green";\nconsole.log(color);\n');
    await page.getByRole("button", { name: "Check my code" }).click();
    await expect(page.getByText("+20 XP").first()).toBeVisible();
    await expect(page.getByText("260 XP")).toBeVisible();

    await page.getByRole("button", { name: "Check my code" }).click();
    await expect(page.getByLabel("Test results")).toBeVisible();
    await expect(page.getByText("260 XP")).toBeVisible();
  });

  test("the paused banner can go back to the teacher's code and return", async ({ page }) => {
    await open(page, "dark");
    const editor = page.getByRole("textbox", { name: /Code editor/ });
    await expect(page.getByText("You're in control")).toBeVisible();
    await editor.click();
    await page.keyboard.type("// mine");
    await page.getByRole("button", { name: "Back to teacher's code" }).click();
    await expect(page.getByText("Viewing the teacher's code")).toBeVisible();
    await expect(editor).not.toContainText("// mine");
    await page.getByRole("button", { name: "Back to my code" }).click();
    await expect(editor).toContainText("// mine");
  });
});

test.describe("phone", () => {
  test.use({ viewport: sizes.mobile, hasTouch: true });

  test("the output dock sits under the code, and the challenge is a bottom sheet", async ({ page }) => {
    await open(page, "dark");
    await page.getByLabel("Seek").fill(String(secondRun + 1));
    await page.getByRole("tab", { name: /Console/ }).click();
    await expect(page.getByRole("tab", { name: /Console/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("list", { name: "Console" })).toBeInViewport();

    await page.getByLabel("Seek").fill(String(challengeAt));
    const card = page.getByRole("status", { name: "Challenge" });
    // The sheet slides up, so wait for it to settle above the player bar.
    await expect(async () => {
      const box = (await card.boundingBox())!;
      const bar = (await page.getByLabel("Seek").boundingBox())!;
      expect(box.width).toBeGreaterThan(370);
      expect(box.y + box.height).toBeLessThanOrEqual(bar.y + 1);
    }).toPass();
  });
});
