import { test as base, expect, type Page } from "@playwright/test";

/** Fails a test on uncaught page errors or app console errors (external images/favicons are allowed to fail offline). */
export const test = base.extend<{ errors: string[] }>({
  errors: async ({ page }, provide) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() !== "error") return;
      const t = m.text();
      if (/Failed to load resource|net::ERR_|favicon|ERR_TUNNEL|ERR_NAME_NOT_RESOLVED/.test(t)) return;
      errors.push(t.slice(0, 300));
    });
    await provide(errors);
    expect(errors, "console / page errors").toEqual([]);
  },
});
export { expect };

/** Waits until the local store has loaded the starter library. */
export async function ready(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 });
}

export const isMobile = (page: Page) => (page.viewportSize()?.width ?? 1440) < 1024;
