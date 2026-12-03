import AxeBuilder from "@axe-core/playwright";
import { expect, ready, test } from "./fixtures";

const ROUTES = ["/", "/resources", "/categories", "/collections", "/workflows", "/inbox", "/review", "/settings"];

for (const scheme of ["light", "dark"] as const) {
  test.describe(`axe WCAG 2.2 AA (${scheme})`, () => {
    test.use({ colorScheme: scheme });
    for (const route of ROUTES) {
      test(route, async ({ page }) => {
        await ready(page, route);
        await page.waitForTimeout(400);
        const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
        const bad = r.violations
          .filter((v) => v.impact === "serious" || v.impact === "critical")
          .map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
        expect(bad).toEqual([]);
      });
    }
    test("resource detail", async ({ page }) => {
      await ready(page, "/resources?q=godly");
      await page.getByRole("link", { name: /Godly/ }).first().click();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
    });
  });
}
