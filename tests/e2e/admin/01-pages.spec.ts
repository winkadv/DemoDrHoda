/**
 * Every admin page: it loads, it has a heading, its controls have names, nothing overflows at desktop
 * or phone width, and every dashboard link on it resolves. A screenshot of each page is kept.
 */
import { adminRoutes, record, RESULTS, test } from "../support/audit";

const routes = await adminRoutes();
const linkStatus = new Map<string, number>();

for (const route of routes) {
  test(`page ${route}`, async ({ audited: page }) => {
    const started = Date.now();
    const res = await page.goto(route, { waitUntil: "load" });
    const ms = Date.now() - started;
    const status = res?.status() ?? 0;
    if (status !== 200) return record({ severity: "critical", area: "Pages", route, what: `Page returns HTTP ${status}` });
    await page.waitForLoadState("networkidle").catch(() => {});
    if (ms > 6000) record({ severity: "low", area: "Performance", route, what: `Slow page load (${(ms / 1000).toFixed(1)}s, dev server)` });

    const a11y = await page.evaluate(() => {
      const visible = (e: Element) => { const r = (e as HTMLElement).getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden"; };
      const name = (e: Element) => (e.getAttribute("aria-label") || e.getAttribute("title") || e.textContent || "").trim();
      const labelled = (e: Element) => {
        const id = e.id;
        return !!(e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || e.getAttribute("title") || e.closest("label") || (id && document.querySelector(`label[for="${CSS.escape(id)}"]`)));
      };
      const fields = [...document.querySelectorAll("main input, main select, main textarea")].filter((e) => visible(e) && !["hidden", "submit", "button"].includes((e as HTMLInputElement).type));
      return {
        h1: [...document.querySelectorAll("h1")].filter(visible).length,
        unlabeled: fields.filter((e) => !labelled(e)).map((e) => `${e.tagName.toLowerCase()}[name=${e.getAttribute("name") ?? "?"}]`),
        unnamedButtons: [...document.querySelectorAll("button, [role=button]")].filter((e) => visible(e) && !name(e) && !e.querySelector("img[alt]:not([alt=''])")).map((e) => e.outerHTML.slice(0, 120)),
        noAlt: [...document.querySelectorAll("main img")].filter((e) => !e.hasAttribute("alt")).map((e) => (e as HTMLImageElement).src.slice(-60)),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        links: [...new Set([...document.querySelectorAll<HTMLAnchorElement>("a[href^='/admin']")].map((a) => a.getAttribute("href")!))],
      };
    });
    if (!a11y.h1) record({ severity: "low", area: "Accessibility", route, what: "No visible page heading (h1)" });
    if (a11y.unlabeled.length) record({ severity: "medium", area: "Accessibility", route, what: `${a11y.unlabeled.length} form field(s) without a label`, detail: a11y.unlabeled.slice(0, 12).join(", ") });
    if (a11y.unnamedButtons.length) record({ severity: "medium", area: "Accessibility", route, what: `${a11y.unnamedButtons.length} button(s) without an accessible name`, detail: a11y.unnamedButtons.slice(0, 4).join(" | ") });
    if (a11y.noAlt.length) record({ severity: "low", area: "Accessibility", route, what: `${a11y.noAlt.length} image(s) without alt`, detail: a11y.noAlt.slice(0, 5).join(", ") });
    if (a11y.overflow > 1) record({ severity: "medium", area: "Layout", route, what: `Horizontal overflow at 1440px (${a11y.overflow}px)` });

    await page.screenshot({ path: `${RESULTS}/screens/desktop${route.replace(/\//g, "_")}.png`, fullPage: true });

    // Phone width: the dashboard should not scroll sideways.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    const phoneOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (phoneOverflow > 1) record({ severity: "medium", area: "Layout", route, what: `Horizontal overflow at phone width 390px (${phoneOverflow}px)` });
    await page.screenshot({ path: `${RESULTS}/screens/phone${route.replace(/\//g, "_")}.png`, fullPage: true });

    // Dashboard links on the page (exports and sign-out excluded: they act, not navigate).
    for (const href of a11y.links.filter((h) => !/export|sign-out|logout/.test(h))) {
      if (!linkStatus.has(href)) linkStatus.set(href, (await page.request.get(href, { maxRedirects: 5 })).status());
      const st = linkStatus.get(href)!;
      if (st >= 400) record({ severity: st >= 500 ? "critical" : "high", area: "Links", route, what: `Broken link → HTTP ${st}`, detail: href });
    }
  });
}
