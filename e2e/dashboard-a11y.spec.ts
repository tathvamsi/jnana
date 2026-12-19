/** WCAG AA colour contrast, checked by axe on the dashboard in both themes and both sizes. */
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const STARTED = { lessons: { "js-hello-world": "done", "js-variables": "started" }, last: "js-variables", order: ["js-hello-world", "js-variables"], days: {} };
const sizes = { "1440x900": { width: 1440, height: 900 }, "375x812": { width: 375, height: 812 } } as const;

for (const [name, size] of Object.entries(sizes)) {
  for (const theme of ["dark", "light"] as const) {
    for (const state of ["with progress", "new learner"] as const) {
      test(`axe: ${name} ${theme}, ${state}`, async ({ page }) => {
        await page.setViewportSize(size);
        await page.addInitScript(([t, j]) => {
          if (window !== window.top) return;
          localStorage.setItem("codescrim-theme", t as string);
          localStorage.setItem("codescrim:onboarding", JSON.stringify({ dismissed: true }));
          if (j) localStorage.setItem("codescrim:journey", j as string);
        }, [theme, state === "with progress" ? JSON.stringify(STARTED) : ""]);
        await page.goto(state === "with progress" ? "/dashboard" : "/dashboard?tab=completed");
        await expect(page.getByRole("tablist")).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(500);
        const results = await new AxeBuilder({ page }).withRules(["color-contrast", "link-name", "button-name", "aria-valid-attr-value", "aria-required-children"]).analyze();
        const summary = results.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 4).map((n) => `${n.target.join(" ")} → ${n.any[0]?.message ?? ""}`).join(" | ")}`);
        expect(summary, summary.join("\n")).toEqual([]);
      });
    }
  }
}
