import { readFileSync } from "node:fs";
import { expect, isMobile, ready, test } from "./fixtures";

test.describe("library", () => {
  test("dashboard shows the starter library", async ({ page, errors }) => {
    void errors;
    await ready(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: /Awwwards/ }).first()).toBeVisible();
  });

  test("search in Hebrew and English, URL stays in sync", async ({ page, errors }) => {
    void errors;
    await ready(page, "/resources");
    const box = page.getByRole("searchbox", { name: "חיפוש בספרייה" }).or(page.getByRole("textbox", { name: "חיפוש בספרייה" }));
    await box.fill("godly");
    await expect(page.getByRole("link", { name: /Godly/ }).first()).toBeVisible();
    await expect(page).toHaveURL(/q=godly/);
    await box.fill("השראה");
    await expect(page.getByRole("status").filter({ hasText: /תוצא/ })).not.toHaveText(/^0 /);
    await box.fill("zzzz-nothing-here");
    await expect(page.getByText("לא נמצאו משאבים").filter({ visible: true })).toBeVisible();
  });

  test("command palette opens with Ctrl+K and navigates", async ({ page, errors }) => {
    void errors;
    await ready(page);
    await page.keyboard.press("Control+k");
    const input = page.getByPlaceholder("חיפוש כלי, קטגוריה, תגית או פקודה…");
    await expect(input).toBeVisible();
    await input.fill("Awwwards");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/resources\/[0-9a-f-]{36}/);
    await expect(page.getByRole("heading", { level: 1, name: /Awwwards/ })).toBeVisible();
  });
});

test.describe("adding", () => {
  test("duplicate URL is caught before saving", async ({ page, errors }) => {
    void errors;
    await ready(page);
    await page.getByRole("button", { name: "הוסף משאב" }).filter({ visible: true }).first().click();
    await page.getByLabel("כתובת האתר או הריפו").fill("https://awwwards.com/?utm_source=x");
    await expect(page.getByText("כבר קיים בספרייה")).toBeVisible();
    await expect(page.getByRole("button", { name: "המשך" })).toBeDisabled();
  });

  test("add a resource end to end (works offline: falls back to manual details)", async ({ page, errors }) => {
    void errors;
    await ready(page);
    await page.getByRole("button", { name: "הוסף משאב" }).filter({ visible: true }).first().click();
    await page.getByLabel("כתובת האתר או הריפו").fill("https://example.org/e2e-tool");
    await page.getByRole("button", { name: "המשך" }).click();
    const save = page.getByRole("button", { name: "שמור לספרייה" });
    await expect(save).toBeVisible({ timeout: 30_000 });
    await page.getByRole("textbox", { name: "שם הכלי" }).fill("E2E Tool");
    await page.getByRole("textbox", { name: "תיאור קצר בעברית" }).fill("כלי שנוסף בבדיקה אוטומטית");
    await save.click();
    await expect(page.getByText("E2E Tool נוסף לספרייה")).toBeVisible();
    await page.goto("/resources?q=E2E");
    await expect(page.getByRole("link", { name: /E2E Tool/ }).first()).toBeVisible();
  });

  test("metadata API refuses internal addresses (SSRF)", async ({ request }) => {
    for (const url of ["http://127.0.0.1:3200/api/health", "http://169.254.169.254/latest/meta-data/", "http://[::1]/", "http://10.0.0.1/", "file:///etc/passwd"]) {
      const res = await request.post("/api/metadata", { data: { url } });
      expect(res.status(), url).toBeGreaterThanOrEqual(400);
      expect(res.status(), url).toBeLessThan(500);
    }
  });
});

test.describe("editing", () => {
  test("notes autosave and survive a reload; favorite shows in favorites", async ({ page, errors }) => {
    void errors;
    await ready(page, "/resources?q=godly");
    await page.getByRole("link", { name: /Godly/ }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: /Godly/ })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "הערות אישיות" })).toHaveCount(0);
    await page.getByRole("button", { name: "עריכה" }).click();
    const notes = page.getByRole("textbox", { name: "הערות אישיות" });
    await notes.fill("נבדק בבדיקת e2e");
    await notes.blur();
    await page.getByRole("button", { name: /הוסף את Godly למועדפים|Godly.*מועדפ/ }).first().click();
    await page.waitForTimeout(800);
    await page.reload();
    await expect(page.getByText("נבדק בבדיקת e2e")).toBeVisible();
    await page.goto("/favorites");
    await expect(page.getByRole("link", { name: /Godly/ }).first()).toBeVisible();
  });

  test("delete with undo restores the resource", async ({ page, errors }) => {
    void errors;
    await ready(page, "/resources?q=godly");
    await page.getByRole("link", { name: /Godly/ }).first().click();
    await page.getByRole("button", { name: "פעולות נוספות" }).click();
    await page.getByRole("menuitem", { name: "מחק משאב" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "מחק" }).click();
    await expect(page.getByText("Godly נמחק")).toBeVisible();
    await page.getByRole("button", { name: "בטל" }).click();
    await page.goto("/resources?q=godly");
    await expect(page.getByRole("link", { name: /Godly/ }).first()).toBeVisible();
  });

  test("create a collection and add a tool to it", async ({ page, errors }) => {
    void errors;
    await ready(page, "/collections");
    await page.getByRole("button", { name: /אוסף/ }).filter({ visible: true }).first().click();
    await page.getByLabel("שם האוסף").fill("לקוח בדיקה");
    await page.getByRole("dialog").getByRole("button", { name: /צור|שמור/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "לקוח בדיקה" })).toBeVisible();
    await page.getByRole("button", { name: "הוסף כלים" }).filter({ visible: true }).first().click();
    await page.getByPlaceholder("חיפוש בספרייה…").fill("godly");
    await page.getByRole("option", { name: /Godly/ }).first().click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "הסר את Godly מהאוסף" })).toBeVisible();
  });
});

test.describe("capture", () => {
  test("share target: plain text goes straight to the Inbox", async ({ page, errors }) => {
    void errors;
    await ready(page, "/share?title=" + encodeURIComponent("רעיון מהטלפון") + "&text=" + encodeURIComponent("לבדוק כלי אנימציה לדף הנחיתה"));
    await expect(page.getByRole("heading", { name: "נשמר ב-Inbox" })).toBeVisible({ timeout: 15_000 });
    await page.goto("/inbox");
    await expect(page.getByRole("link", { name: /רעיון מהטלפון/ }).first()).toBeVisible();
  });

  test("share target: a website asks whether to add it or keep it in the Inbox", async ({ page, errors }) => {
    void errors;
    await ready(page, "/share?url=" + encodeURIComponent("https://example.com/new-tool"));
    await expect(page.getByRole("heading", { name: "מה לעשות עם הקישור?" })).toBeVisible();
    await page.getByRole("button", { name: /שמור ל-Inbox/ }).click();
    await expect(page.getByRole("heading", { name: "נשמר ב-Inbox" })).toBeVisible({ timeout: 20_000 });
  });

  test("share target: a tool already in the library is recognised", async ({ page, errors }) => {
    void errors;
    await ready(page, "/share?url=" + encodeURIComponent("https://www.godly.website/"));
    await expect(page.getByText(/הכלי כבר נמצא בספרייה/)).toBeVisible();
    await expect(page.getByRole("link", { name: /פתח בספרייה/ })).toBeVisible();
  });

  test("full JSON backup downloads and parses", async ({ page, errors }) => {
    void errors;
    await ready(page, "/settings");
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /ייצוא גיבוי מלא/ }).click()]);
    const data = JSON.parse(readFileSync((await dl.path())!, "utf8"));
    expect(data.resources.length).toBeGreaterThanOrEqual(24);
    expect(data.categories.length).toBe(14);
  });
});

test.describe("navigation", () => {
  test("skip link is the first tab stop", async ({ page, errors }) => {
    void errors;
    await ready(page);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "דלג לתוכן הראשי" })).toBeFocused();
  });

  test("mobile menu navigates", async ({ page, errors }) => {
    void errors;
    test.skip(!isMobile(page), "mobile only");
    await ready(page);
    await page.getByRole("button", { name: "פתח תפריט" }).click();
    await page.getByRole("dialog").getByRole("link", { name: /קטגוריות/ }).click();
    await expect(page).toHaveURL(/\/categories$/);
  });
});

test.describe("inbox", () => {
  test("unverified links are summarised once, and verifying one updates the summary", async ({ page, errors }) => {
    void errors;
    await ready(page, "/inbox");
    await page.getByRole("link", { name: /10 ריפוז חינמיים/ }).filter({ visible: true }).first().click();
    await expect(page.getByText("6 מתוך 6 לא אומתו מול המקור · לא מופיע בכיתוב").filter({ visible: true })).toHaveCount(1);
    // the shared reason is not repeated on every row
    await expect(page.getByText("לא מופיע בכיתוב", { exact: true })).toHaveCount(0);
    await page.getByRole("checkbox", { name: /^Impeccable: אומת/ }).filter({ visible: true }).click();
    await expect(page.getByText(/^5 מתוך 6 לא אומתו מול המקור/).filter({ visible: true })).toBeVisible();
  });
});
