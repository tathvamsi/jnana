import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1280, height: 900 } });

test("the Nila showcase uses the Nila theme: dark by default, mint accent", async ({ page }) => {
  await page.goto("/design");
  await expect(page.getByRole("heading", { level: 1, name: "Nila" })).toBeVisible();
  const read = (name: string) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect((await read("--color-accent")).toLowerCase()).toBe("#34d399");
  expect((await read("--color-background-body")).toLowerCase()).toBe("#0b0d10");
  expect(await page.getByRole("heading", { level: 1 }).evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Geist");
});

test("the switcher offers light, dark and system, and remembers the choice", async ({ page }) => {
  await page.goto("/design");
  const group = page.getByRole("radiogroup", { name: "Colour theme" });
  await group.getByRole("radio", { name: "Light" }).check({ force: true });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await page.evaluate(() => localStorage.getItem("jnana-theme"))).toBe("light");
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--color-background-body").trim().toLowerCase())).toBe("#f7f8fa");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await page.emulateMedia({ colorScheme: "dark" });
  await group.getByRole("radio", { name: "System" }).check({ force: true });
  expect(await page.evaluate(() => localStorage.getItem("jnana-theme"))).toBe("system");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("buttons, tabs, dialog, toast and menu all work", async ({ page }) => {
  await page.goto("/design");
  await page.getByRole("tab", { name: /Started/ }).click();
  await expect(page.getByText("Selected: started")).toBeVisible();
  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect(page.getByRole("dialog")).toContainText("Pause and try it yourself");
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Show toast" }).click();
  await expect(page.getByText("Saved to your learning path").first()).toBeVisible();
  await page.getByRole("button", { name: "More actions" }).click();
  await expect(page.getByRole("menuitem", { name: "Restart lesson" })).toBeVisible();
});

for (const theme of ["dark", "light"] as const) {
  test(`showcase screenshot, ${theme}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("jnana-theme", t), theme);
    await page.goto("/design");
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`design-${theme}.png`, { fullPage: true, animations: "disabled", maxDiffPixelRatio: 0.01 });
  });
}
