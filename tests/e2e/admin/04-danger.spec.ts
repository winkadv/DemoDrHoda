/**
 * Runs last: the archive/delete/disable actions. On each page with one, click it (accepting the
 * confirmation) and record the outcome. Rows created by the e2e run are preferred; your own account
 * and the e2e account are never touched.
 */
import { adminRoutes, E2E_USER, record, test } from "../support/audit";

// Roles are left out: archiving the first role could be Owner, which the e2e account itself relies on.
const routes = (await adminRoutes()).filter((r) => !/\/new$|^\/admin$|account|audit|roles/.test(r));

for (const route of routes) {
  test(`danger ${route}`, async ({ audited: page }) => {
    await page.goto(route);
    await page.waitForLoadState("networkidle").catch(() => {});
    if ((await page.locator("main").textContent())?.includes(E2E_USER)) return;
    const buttons = page.locator("main button.admin-btn-danger, main button[class*=danger]");
    const n = await buttons.count();
    if (!n) return;
    // One per page is enough to prove the action works; it also keeps most content in place.
    const b = buttons.first();
    if (!(await b.isVisible().catch(() => false))) return;
    const label = ((await b.textContent()) ?? "").trim();
    const form = b.locator("xpath=ancestor::form[1]");
    const before = page.url();
    await b.click();
    const msg = form.locator("[role=status], [role=alert]").first();
    const out = await Promise.race([
      msg.waitFor({ state: "visible", timeout: 12_000 }).then(async () => ({ kind: (await msg.getAttribute("role")) === "alert" ? "error" : "ok", text: (await msg.textContent())?.trim() ?? "" })),
      page.waitForURL((u) => u.toString() !== before, { timeout: 12_000 }).then(() => ({ kind: "navigated", text: page.url() })),
    ]).catch(() => ({ kind: "nothing", text: "" }));
    if (out.kind === "error") record({ severity: "medium", area: "Archive/delete", route, what: `"${label}" returned an error`, detail: out.text });
    if (out.kind === "nothing") record({ severity: "high", area: "Archive/delete", route, what: `"${label}" gave no feedback (no message, no navigation)` });
  });
}
