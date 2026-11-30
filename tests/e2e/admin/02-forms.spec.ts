/**
 * Every form on every admin page: fill each editable field with a value fitting its type, submit,
 * and record the outcome (saved, error, nothing, server error). After a save, reload and check that
 * the text values were kept. Archive/delete forms run in 04-danger; passwords and sign-out are skipped.
 */
import type { Locator, Page } from "@playwright/test";
import { adminRoutes, record, test } from "../support/audit";

const routes = await adminRoutes();
const RUN = `E2E${Date.now() % 100000}`;
const IMAGE = "tests/e2e/fixtures/e2e-image.png";

type Filled = { name: string; value: string };

/** Fills one form's fields and returns the text values it set (for the persistence check). */
async function fill(form: Locator, route: string): Promise<Filled[]> {
  const set: Filled[] = [];
  const fields = form.locator("input, textarea, select");
  const n = await fields.count();
  for (let i = 0; i < n; i++) {
    const f = fields.nth(i);
    const info = await f.evaluate((e) => {
      const el = e as HTMLInputElement;
      const r = el.getBoundingClientRect();
      const ar = el.dir === "rtl" || el.lang === "ar" || !!el.closest("[dir=rtl], [lang=ar]") || /(^|[._\-\[])ar([._\-\]]|$)/i.test(el.name);
      return { tag: el.tagName.toLowerCase(), type: (el.type || "").toLowerCase(), name: el.name, visible: r.width > 0 && r.height > 0, disabled: el.disabled || el.readOnly, pattern: el.getAttribute("pattern"), max: el.maxLength > 0 ? el.maxLength : 0, min: el.min, accept: el.accept, ar, value: el.value };
    });
    if (!info.visible || info.disabled || ["hidden", "submit", "button", "password", "search", "reset"].includes(info.type)) continue;
    if (route === "/admin/account" && info.name === "username") continue;
    const text = (v: string) => (info.max ? v.slice(0, info.max) : v);
    try {
      if (info.tag === "select") {
        const options = await f.locator("option").evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter((v) => v !== ""));
        const other = options.find((v) => v !== info.value);
        if (other) await f.selectOption(other);
      } else if (info.type === "checkbox") {
        await f.setChecked(!(await f.isChecked()));
      } else if (info.type === "radio") {
        if (!(await f.isChecked())) await f.check();
      } else if (info.type === "file") {
        if (!info.accept || /image/.test(info.accept)) await f.setInputFiles(IMAGE);
      } else if (info.pattern) {
        continue; // a constrained code field (slug, phone format…): keep its current value
      } else {
        const v =
          info.type === "number" ? String(Number(info.min) > 0 ? Number(info.min) : 1)
          : info.type === "date" ? new Date().toISOString().slice(0, 10)
          : info.type === "time" ? "10:30"
          : info.type === "datetime-local" ? new Date().toISOString().slice(0, 16)
          : info.type === "url" || /url|href|link/i.test(info.name) ? "https://example.com/e2e"
          : info.type === "email" ? "e2e@example.com"
          : info.type === "tel" || /phone|whatsapp/i.test(info.name) ? "+201001234567"
          : info.type === "color" ? "#005a54"
          : /slug|key|username/i.test(info.name) ? text(`e2e-${RUN.toLowerCase()}-${i}`)
          : info.ar ? text(`نص اختبار ${RUN} ${i}`)
          : text(`${RUN} test ${info.name || i}`);
        await f.fill(v);
        if (info.tag === "textarea" || ["text", "url", "email", "tel", ""].includes(info.type)) set.push({ name: info.name, value: v });
      }
    } catch (e) {
      record({ severity: "low", area: "Forms", route, what: `Field could not be filled: ${info.name || info.tag}`, detail: String(e).split("\n")[0] });
    }
  }
  return set;
}

/** Submits and waits for the form's own message, a navigation, or nothing. */
async function submit(page: Page, form: Locator, button: Locator) {
  const before = page.url();
  const invalid = await form.evaluate((f) => [...(f as HTMLFormElement).elements].filter((e) => !(e as HTMLInputElement).checkValidity?.()).map((e) => `${(e as HTMLInputElement).name}: ${(e as HTMLInputElement).validationMessage}`));
  if (invalid.length) return { kind: "invalid" as const, text: invalid.join("; ") };
  await button.click();
  const msg = form.locator("[role=status], [role=alert]").first();
  const outcome = await Promise.race([
    msg.waitFor({ state: "visible", timeout: 12_000 }).then(async () => ({ kind: (await msg.getAttribute("role")) === "alert" ? ("error" as const) : ("ok" as const), text: (await msg.textContent())?.trim() ?? "" })),
    page.waitForURL((u) => u.toString() !== before, { timeout: 12_000 }).then(() => ({ kind: "navigated" as const, text: page.url() })),
  ]).catch(() => ({ kind: "nothing" as const, text: "" }));
  return outcome;
}

for (const route of routes) {
  test(`forms ${route}`, async ({ audited: page }) => {
    await page.goto(route);
    await page.waitForLoadState("networkidle").catch(() => {});
    // Collapsed sections hide fields; open them all so everything can be edited.
    await page.locator("details:not([open]) > summary").evaluateAll((ss) => ss.forEach((s) => ((s.parentElement as HTMLDetailsElement).open = true)));
    const count = await page.locator("main form").count();
    for (let i = 0; i < count; i++) try {
      // Follow this exact form, not "the i-th form": saving can re-sort a list (menus by sort order,
      // leads by status), which moves the row and would make a position-based check read another row.
      const token = `f${i}`;
      if (!(await page.locator("main form").nth(i).isVisible().catch(() => false))) continue;
      await page.locator("main form").nth(i).evaluate((f, t) => { (f as HTMLElement).dataset.e2e = t; }, token);
      const form = page.locator(`main form[data-e2e="${token}"]`);
      const rowId = await form.locator("input[type=hidden][name=id]").first().inputValue().catch(() => "");
      const button = form.locator("button[type=submit], button:not([type]), input[type=submit]").last();
      if (!(await button.count())) continue;
      const label = ((await button.textContent()) ?? "").trim();
      const danger = await button.evaluate((b) => /danger/.test(b.className));
      // Exports download a file (checked in the buttons pass); archive/delete run last in 04-danger.
      if (danger || /sign out|log ?out|archive|delete|remove|disable|reset password|export|csv/i.test(label)) continue;
      if (await button.isDisabled()) {
        // Some editors only enable Save once something changed: fill first, then check again.
        await fill(form, route);
        if (await button.isDisabled()) { record({ severity: "low", area: "Forms", route, what: `"${label}" stays disabled after editing every field`, detail: `form #${i}` }); continue; }
      }
      // Language tabs keep one language's fields hidden: fill each tab in turn.
      const tabs = form.locator("[role=tab]");
      const filled: Filled[] = [];
      for (let t = 0; t < (await tabs.count()); t++) { await tabs.nth(t).click().catch(() => {}); filled.push(...(await fill(form, route))); }
      if (!(await tabs.count())) filled.push(...(await fill(form, route)));
      const out = await submit(page, form, button);
      const where = `form #${i} "${label}"`;
      if (out.kind === "invalid") record({ severity: "low", area: "Forms", route, what: `${where}: browser validation blocked the test values`, detail: out.text.slice(0, 300) });
      else if (out.kind === "error") record({ severity: "medium", area: "Forms", route, what: `${where}: save returned an error`, detail: out.text });
      else if (out.kind === "nothing") record({ severity: "high", area: "Forms", route, what: `${where}: no feedback after submit (no message, no navigation)` });
      // Persistence: reload and compare what the same row's form shows now. "Add/create/upload" forms
      // clear themselves after a save by design (the new row appears elsewhere), so they are skipped.
      else if (out.kind === "ok" && filled.length && !/add|create|upload|new|إضافة|إنشاء|رفع/i.test(label)) {
        await page.reload();
        await page.waitForLoadState("networkidle").catch(() => {});
        const again = rowId ? page.locator("main form").filter({ has: page.locator(`input[type=hidden][name=id][value="${rowId}"]`) }).first() : page.locator("main form").nth(i);
        const lost: string[] = [];
        for (const f of filled.filter((x) => x.name)) {
          const now = await again.locator(`[name="${f.name}"]`).first().inputValue().catch(() => null);
          if (now !== null && now !== f.value) lost.push(`${f.name} (sent "${f.value.slice(0, 30)}", shows "${now.slice(0, 30)}")`);
        }
        if (lost.length) record({ severity: "high", area: "Forms", route, what: `${where}: "Saved" shown but ${lost.length} value(s) not kept after reload`, detail: lost.slice(0, 6).join("; ") });
        await page.locator("details:not([open]) > summary").evaluateAll((ss) => ss.forEach((s) => ((s.parentElement as HTMLDetailsElement).open = true)));
      }
      // Leaving a page after "navigated" means the remaining forms belong to the old page: go back.
      if (out.kind === "navigated") { await page.goto(route); await page.waitForLoadState("networkidle").catch(() => {}); }
    } catch (e) {
      record({ severity: "medium", area: "Forms", route, what: `form #${i}: could not be exercised (stuck or detached)`, detail: String(e).split("\n")[0] });
      await page.goto(route).catch(() => {});
    }
  });
}
