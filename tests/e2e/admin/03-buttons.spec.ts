/**
 * Every non-submit button on every admin page (tabs, toggles, add/remove rows, menus): click it and
 * record buttons that throw or visibly do nothing. Sign-out and the dashboard language switch are
 * skipped so the session and the English labels stay as they are.
 */
import { adminRoutes, record, test } from "../support/audit";

const routes = await adminRoutes();
const SKIP = /sign out|log ?out|تسجيل الخروج|^(en|ar|english|عربي|العربية)$/i;

for (const route of routes) {
  test(`buttons ${route}`, async ({ audited: page }) => {
    await page.goto(route);
    await page.waitForLoadState("networkidle").catch(() => {});
    const total = await page.locator("main button[type=button], main [role=tab], main summary").count();
    for (let i = 0; i < total; i++) {
      const b = page.locator("main button[type=button], main [role=tab], main summary").nth(i);
      if (!(await b.isVisible().catch(() => false)) || (await b.isDisabled().catch(() => true))) continue;
      const label = ((await b.getAttribute("aria-label")) || (await b.textContent()) || "").trim().replace(/\s+/g, " ").slice(0, 50);
      if (SKIP.test(label) || /danger/.test((await b.getAttribute("class")) ?? "")) continue;
      const before = await page.evaluate(() => document.querySelector("main")?.innerHTML.length + ":" + location.href + ":" + document.querySelectorAll("[open], [aria-expanded=true], [aria-selected=true], [role=dialog]").length);
      try {
        await b.click({ timeout: 5000 });
      } catch (e) {
        record({ severity: "medium", area: "Buttons", route, what: `Button "${label}" cannot be clicked`, detail: String(e).split("\n")[0] });
        continue;
      }
      await page.waitForTimeout(400);
      const after = await page.evaluate(() => document.querySelector("main")?.innerHTML.length + ":" + location.href + ":" + document.querySelectorAll("[open], [aria-expanded=true], [aria-selected=true], [role=dialog]").length);
      if (before === after) record({ severity: "low", area: "Buttons", route, what: `Button "${label}" has no visible effect` });
      // A button that navigated away: come back for the rest.
      if (!page.url().endsWith(route)) { await page.goto(route); await page.waitForLoadState("networkidle").catch(() => {}); }
    }
  });
}
