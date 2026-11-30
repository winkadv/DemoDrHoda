/**
 * LOCAL QA ONLY (Phase 6a gate): one account per default role (clinic staff limited to Tanta), then
 * a real browser signs in as each and requests every admin URL directly. Allowed URLs must load
 * (200); every other one must be 404; no console errors. Refuses any non-localhost database.
 * Usage: npx tsx --env-file=.env scripts/qa/admin-matrix.ts [--base http://localhost:3100]
 */
import { and, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { chromium } from "playwright";
import * as s from "../../src/server/db/schema";
import { hashPassword } from "../../src/server/auth/password";
import { DEFAULT_ROLES, type Permission } from "../../src/server/rbac/permissions";

const BASE = process.argv[process.argv.indexOf("--base") + 1]?.startsWith("http") ? process.argv[process.argv.indexOf("--base") + 1]! : "http://localhost:3100";
if (!/@localhost[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("Refusing: DATABASE_URL must point to localhost");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema: s });
const PASSWORD = "local matrix password 2026";

const clinics = Object.fromEntries((await db.select().from(s.clinic)).map((c) => [c.key, c.id]));
const someBooking = async (clinicId: string) => (await db.select().from(s.bookingRequest).where(and(eq(s.bookingRequest.clinicId, clinicId), isNull(s.bookingRequest.archivedAt))).limit(1))[0]?.id;
const [lead] = await db.select().from(s.phoneLead).limit(1);
const [testimonial] = await db.select().from(s.testimonial).limit(1);
const [article] = await db.select().from(s.article).limit(1);
const [faq] = await db.select().from(s.faq).limit(1);
const [anyUser] = await db.select().from(s.user).limit(1);
const [anyRole] = await db.select().from(s.role).limit(1);
const [technique] = await db.select().from(s.technique).limit(1);
const [privatePhoto] = await db.select().from(s.media).where(eq(s.media.bucket, "private")).limit(1);
const tantaBooking = await someBooking(clinics.tanta!);
const cairoBooking = await someBooking(clinics.cairo!);

/** URL → what it needs. `clinic` marks clinic-scoped rows (Tanta staff may open Tanta, never Cairo). */
const URLS: { url: string; need: Permission | null; clinic?: string }[] = [
  { url: "/admin", need: null }, { url: "/admin/account", need: null },
  { url: "/admin/bookings", need: "booking.view" },
  ...(tantaBooking ? [{ url: `/admin/bookings/${tantaBooking}`, need: "booking.view" as Permission, clinic: "tanta" }] : []),
  ...(cairoBooking ? [{ url: `/admin/bookings/${cairoBooking}`, need: "booking.view" as Permission, clinic: "cairo" }] : []),
  { url: "/admin/bookings/export", need: "booking.export" },
  { url: "/admin/leads", need: "lead.view" }, ...(lead ? [{ url: `/admin/leads/${lead.id}`, need: "lead.view" as Permission }] : []),
  { url: "/admin/leads/export", need: "lead.export" },
  { url: "/admin/clinics", need: "clinic.view" }, { url: `/admin/clinics/${clinics.tanta}`, need: "clinic.view", clinic: "tanta" }, { url: `/admin/clinics/${clinics.cairo}`, need: "clinic.view", clinic: "cairo" },
  { url: "/admin/settings", need: "settings.view" },
  { url: "/admin/testimonials", need: "testimonial.view" }, { url: "/admin/testimonials/new", need: "testimonial.create" }, ...(testimonial ? [{ url: `/admin/testimonials/${testimonial.id}`, need: "testimonial.view" as Permission }] : []),
  { url: "/admin/articles", need: "article.view" }, { url: "/admin/articles/new", need: "article.create" }, ...(article ? [{ url: `/admin/articles/${article.id}`, need: "article.view" as Permission }] : []),
  { url: "/admin/faqs", need: "faq.view" }, { url: "/admin/faqs/new", need: "faq.create" }, ...(faq ? [{ url: `/admin/faqs/${faq.id}`, need: "faq.view" as Permission }] : []),
  { url: "/admin/media", need: "media.view" },
  { url: "/admin/pages", need: "page.view" }, { url: "/admin/pages/privacy", need: "page.view" },
  { url: "/admin/ui-strings", need: "ui_strings.view" },
  { url: "/admin/users", need: "user.view" }, { url: "/admin/users/new", need: "user.create" }, ...(anyUser ? [{ url: `/admin/users/${anyUser.id}`, need: "user.view" as Permission }] : []),
  { url: "/admin/roles", need: "role.view" }, { url: "/admin/roles/new", need: "role.create" }, ...(anyRole ? [{ url: `/admin/roles/${anyRole.id}`, need: "role.view" as Permission }] : []),
  { url: "/admin/audit", need: "audit.view" },
  // Phase 6d
  { url: "/admin/sections", need: "page.view" },
  { url: "/admin/techniques", need: "technique.view" }, ...(technique ? [{ url: `/admin/techniques/${technique.id}`, need: "technique.view" as Permission }] : []),
  { url: "/admin/process", need: "process.view" },
  { url: "/admin/quiz", need: "quiz.view" },
  { url: "/admin/menus", need: "nav.view" },
  { url: "/admin/redirects", need: "redirects.view" },
  { url: "/admin/seo", need: "seo.view" },
  ...(privatePhoto ? [{ url: `/admin/media/private/${privatePhoto.id}`, need: "media.view_private" as Permission }] : []),
];

/* ---------------- accounts (created once, reused) */
const accounts: { username: string; role: string; clinic: string | null }[] = DEFAULT_ROLES.filter((r) => r.key !== "owner").map((r) => ({ username: `qa.${r.key.replace(/_/g, "-")}`, role: r.key, clinic: r.key === "clinic_staff" ? "tanta" : null }));
accounts.push({ username: "qa.no-roles", role: "", clinic: null });
for (const a of accounts) {
  const [existing] = await db.select().from(s.user).where(eq(s.user.username, a.username));
  if (existing) continue;
  const id = crypto.randomUUID();
  await db.insert(s.user).values({ id, name: `QA ${a.role || "none"}`, username: a.username, passwordHash: await hashPassword(PASSWORD), mustChangePassword: false, adminLocale: "en", createdBy: "qa" });
  if (a.role) {
    const [role] = await db.select().from(s.role).where(eq(s.role.key, a.role));
    await db.insert(s.userRole).values({ userId: id, roleId: role!.id, clinicId: a.clinic ? clinics[a.clinic]! : null, grantedBy: "qa" });
  }
}

/* ---------------- browser */
const browser = await chromium.launch();
const failures: string[] = [];
let checks = 0;
const anon = await browser.newContext();
for (const u of URLS) {
  const r = await anon.request.get(`${BASE}${u.url}`, { maxRedirects: 0 });
  checks++;
  if (r.status() !== 404) failures.push(`visitor ${u.url} → ${r.status()} (expected 404)`);
}
await anon.close();

for (const a of accounts) {
  const perms = new Set<Permission>(DEFAULT_ROLES.find((r) => r.key === a.role)?.permissions ?? []);
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${BASE}/admin/sign-in`);
  await page.fill("input[name=username]", a.username);
  await page.fill("input[name=password]", PASSWORD);
  await Promise.all([page.waitForURL(/\/admin(\?.*)?$/), page.click("button[type=submit]")]);
  for (const u of URLS) {
    const allowed = u.need === null || (perms.has(u.need) && (!u.clinic || !a.clinic || u.clinic === a.clinic));
    const res = await page.request.get(`${BASE}${u.url}`, { maxRedirects: 0 });
    checks++;
    const expect = allowed ? 200 : 404;
    if (res.status() !== expect) failures.push(`${a.username} ${u.url} → ${res.status()} (expected ${expect})`);
  }
  // Pages rendered in the browser too (navigation, console).
  const isAllowed = (x: (typeof URLS)[number]) => x.need === null || (perms.has(x.need) && (!x.clinic || !a.clinic || x.clinic === a.clinic));
  for (const u of URLS.filter((x) => isAllowed(x) && !x.url.endsWith("/export")).slice(0, 8)) await page.goto(`${BASE}${u.url}`, { waitUntil: "networkidle" });
  if (errors.length) failures.push(`${a.username}: console errors ${errors.join(" | ")}`);
  console.log(`${a.username.padEnd(22)} checked ${URLS.length} URLs`);
  await ctx.close();
}
await browser.close();
await pool.end();
for (const f of failures) console.log(`  FAIL ${f}`);
console.log(failures.length ? `\n${failures.length} failures of ${checks} checks` : `\nAll ${checks} access checks passed (allowed = 200, everything else = 404).`);
process.exitCode = failures.length ? 1 : 0;
