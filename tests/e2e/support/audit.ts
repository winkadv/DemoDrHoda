/**
 * Shared pieces of the dashboard audit: the e2e account, the findings log, a page monitor that turns
 * console errors, page errors and failed requests into findings, and the list of admin routes.
 */
import { test as base, type Page } from "@playwright/test";
import { appendFileSync, mkdirSync } from "node:fs";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as s from "../../../src/server/db/schema";
import { auditEnvironment } from "./environment";

export const E2E_USER = "qa.e2e-owner";
export const E2E_PASSWORD = (() => {
  const password = process.env.E2E_RUN_PASSWORD;
  if (!password) throw new Error("Run the admin audit through playwright.config.ts so it receives a fresh run password.");
  return password;
})();
export const RESULTS = "tests/e2e/.results";
const LOG = `${RESULTS}/findings.jsonl`;

export type Severity = "critical" | "high" | "medium" | "low";
export type Finding = { severity: Severity; area: string; route: string; what: string; detail?: string };

/** Appends one finding; every spec writes here and the report is built from the file. */
export function record(f: Finding) {
  mkdirSync(RESULTS, { recursive: true });
  appendFileSync(LOG, JSON.stringify({ ...f, at: new Date().toISOString() }) + "\n");
}

/** Noise that is not a dashboard problem (dev-only tooling, the browser itself). */
const IGNORED = [/Download the React DevTools/i, /\[HMR\]/, /\[Fast Refresh\]/, /favicon/i, /webpack-hmr|__nextjs|_next\/webpack/i, /ERR_ABORTED/];

/** Watches a page and records what goes wrong on it, tagged with the current route. */
export function monitor(page: Page, area: string) {
  const route = () => new URL(page.url()).pathname;
  page.on("console", (m) => {
    if (m.type() !== "error" || IGNORED.some((r) => r.test(m.text()))) return;
    record({ severity: "medium", area, route: route(), what: "Console error", detail: m.text().slice(0, 600) });
  });
  page.on("pageerror", (e) => record({ severity: "high", area, route: route(), what: "Uncaught page error", detail: String(e).slice(0, 600) }));
  page.on("response", (r) => {
    const st = r.status();
    if (st < 400 || IGNORED.some((x) => x.test(r.url()))) return;
    record({ severity: st >= 500 ? "critical" : "medium", area, route: route(), what: `HTTP ${st} response`, detail: `${r.request().method()} ${r.url()}` });
  });
  // Native confirm() dialogs guard archive/delete; the audit accepts them (Playwright would cancel).
  page.on("dialog", (d) => d.accept().catch(() => {}));
}

export const test = base.extend<{ audited: Page }>({
  // `provide` is Playwright's fixture callback (usually named `use`, which the React hooks rule misreads).
  audited: async ({ page }, provide, info) => {
    monitor(page, info.titlePath[1] ?? info.title);
    await provide(page);
  },
});
export { expect } from "@playwright/test";

/** Every admin page: the static ones plus one existing row of each detail page, read from the database. */
export async function adminRoutes(): Promise<string[]> {
  const { databaseUrl } = auditEnvironment(process.env);
  const pool = new Pool({ connectionString: databaseUrl });
  const db = drizzle(pool, { schema: s });
  const first = async <T extends { id: string }>(rows: Promise<T[]>) => (await rows)[0]?.id;
  try {
    const ids = {
      booking: await first(db.select({ id: s.bookingRequest.id }).from(s.bookingRequest).limit(1)),
      lead: await first(db.select({ id: s.phoneLead.id }).from(s.phoneLead).limit(1)),
      clinic: await first(db.select({ id: s.clinic.id }).from(s.clinic).limit(1)),
      testimonial: await first(db.select({ id: s.testimonial.id }).from(s.testimonial).limit(1)),
      article: await first(db.select({ id: s.article.id }).from(s.article).limit(1)),
      faq: await first(db.select({ id: s.faq.id }).from(s.faq).limit(1)),
      role: await first(db.select({ id: s.role.id }).from(s.role).limit(1)),
      technique: await first(db.select({ id: s.technique.id }).from(s.technique).limit(1)),
    };
    const pageKey = (await db.select({ key: s.page.key }).from(s.page).limit(1))[0]?.key;
    const detail = (base: string, id?: string) => (id ? [`${base}/${id}`] : []);
    return [
      "/admin", "/admin/account",
      "/admin/bookings", ...detail("/admin/bookings", ids.booking),
      "/admin/leads", ...detail("/admin/leads", ids.lead),
      "/admin/clinics", ...detail("/admin/clinics", ids.clinic),
      "/admin/settings",
      "/admin/testimonials", "/admin/testimonials/new", ...detail("/admin/testimonials", ids.testimonial),
      "/admin/articles", "/admin/articles/new", ...detail("/admin/articles", ids.article),
      "/admin/faqs", "/admin/faqs/new", ...detail("/admin/faqs", ids.faq),
      "/admin/media",
      "/admin/pages", ...detail("/admin/pages", pageKey),
      "/admin/sections",
      "/admin/techniques", ...detail("/admin/techniques", ids.technique),
      "/admin/process", "/admin/quiz", "/admin/menus", "/admin/redirects", "/admin/seo", "/admin/ui-strings",
      "/admin/users", "/admin/users/new",
      "/admin/roles", "/admin/roles/new", ...detail("/admin/roles", ids.role),
      "/admin/audit",
    ];
  } finally {
    await pool.end();
  }
}
