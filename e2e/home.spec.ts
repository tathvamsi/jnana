import { expect, test } from "@playwright/test";

test("home page shows the project name", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "CodeScrim home" })).toBeVisible();
});
