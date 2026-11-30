/**
 * LOCAL QA ONLY: Phase 7 browser checks (plan 12, P7-01 to P7-08). Uses the QA accounts created by
 * admin-matrix.ts and writes test rows to the local database only.
 * Usage: npx tsx --env-file=.env scripts/qa/security.ts [--base http://localhost:3100]
 */
import fs from "node:fs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { chromium, type Page } from "playwright";
import sharp from "sharp";
import * as s from "../../src/server/db/schema";
import { loadPrincipal } from "../../src/server/rbac/principal";
import { uploadMedia } from "../../src/server/admin/content";
import { createStorage, storageFromEnv } from "../../src/server/media/storage";

const BASE = process.argv[process.argv.indexOf("--base") + 1]?.startsWith("http") ? process.argv[process.argv.indexOf("--base") + 1]! : "http://localhost:3100";
if (!/@localhost[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("Refusing: DATABASE_URL must point to localhost");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema: s });
const failures: string[] = [];
const check = (ok: boolean, label: string) => { console.log(`${ok ? "ok  " : "FAIL"} ${label}`); if (!ok) failures.push(label); };
const PASSWORD = "local matrix password 2026";
const browser = await chromium.launch();

async function signedIn(username: string) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`${BASE}/admin/sign-in`);
  await page.fill("input[name=username]", username);
  await page.fill("input[name=password]", PASSWORD);
  await Promise.all([page.waitForURL(/\/admin(\?.*)?$/), page.click("button[type=submit]")]);
  return { ctx, page };
}

/** Collects CSP violations (console and the securitypolicyviolation event). */
async function watchCsp(page: Page) {
  const v: string[] = [];
  page.on("console", (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) v.push(m.text()); });
  await page.addInitScript(() => document.addEventListener("securitypolicyviolation", (e) => console.error(`Refused to load (CSP) ${e.violatedDirective} ${e.blockedURI}`)));
  return v;
}

/* P7-01 headers */
for (const path of ["/en", "/ar/techniques/elite-plus", "/admin/sign-in", "/api/health", "/sitemap.xml"]) {
  const r = await fetch(`${BASE}${path}`);
  const h = (k: string) => r.headers.get(k) ?? "";
  check(h("x-content-type-options") === "nosniff" && h("x-frame-options") === "SAMEORIGIN" && /max-age=31536000/.test(h("strict-transport-security")) && h("referrer-policy") === "strict-origin-when-cross-origin" && /camera=\(\)/.test(h("permissions-policy")), `P7-01 security headers on ${path}`);
  if (!path.startsWith("/api") && !path.endsWith(".xml")) check(/frame-ancestors 'self'/.test(h("content-security-policy")) && /object-src 'none'/.test(h("content-security-policy")), `P7-01 CSP on ${path}`);
}
const a1 = (await fetch(`${BASE}/admin/sign-in`)).headers.get("content-security-policy") ?? "";
const a2 = (await fetch(`${BASE}/admin/sign-in`)).headers.get("content-security-policy") ?? "";
const nonce1 = a1.match(/'nonce-([^']+)'/)?.[1];
check(!!nonce1 && nonce1 !== a2.match(/'nonce-([^']+)'/)?.[1] && /'strict-dynamic'/.test(a1) && !/script-src[^;]*'unsafe-inline'/.test(a1), "P7-01 admin CSP: fresh nonce per request, strict-dynamic, no inline scripts");

/* P7-02 zero CSP violations: public pages with interaction, then the admin as Owner-like admin */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const v = await watchCsp(page);
  for (const path of ["/ar", "/en", "/en/techniques/elite-shot", "/ar/clinics/tanta", "/en/book?clinic=tanta&technique=less", "/ar/techniques/which-elite-suits-me", "/en/results", "/en/about"]) {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    await page.mouse.wheel(0, 4000);
    await page.waitForTimeout(300);
  }
  await page.goto(`${BASE}/en`, { waitUntil: "networkidle" });
  await page.locator(".c1-sig__cta [data-book]").click();
  await page.locator("[data-c1-cc] [data-pick=clinic]").first().click();
  check(v.length === 0, `P7-02 public site: zero CSP violations (${v.slice(0, 3).join(" | ")})`);
  await ctx.close();
}
{
  const { ctx, page } = await signedIn("qa.admin");
  const v = await watchCsp(page);
  for (const path of ["/admin", "/admin/bookings", "/admin/settings", "/admin/sections", "/admin/quiz", "/admin/media", "/admin/users", "/admin/articles/new"]) {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  }
  const scripts = await page.evaluate(() => [...document.querySelectorAll("script")].map((x) => ({ src: x.src, nonce: (x as HTMLScriptElement).nonce })));
  check(scripts.every((x) => x.nonce), "P7-02 every admin script carries the nonce");
  check(v.length === 0, `P7-02 admin: zero CSP violations (${v.slice(0, 3).join(" | ")})`);
  await ctx.close();
}

/* P7-03 CSRF: a Server Action posted from another origin is refused */
{
  const manifest = JSON.parse(fs.readFileSync(".next/server/server-reference-manifest.json", "utf8")) as { node: Record<string, unknown> };
  const actionId = Object.keys(manifest.node).find((id) => JSON.stringify(manifest.node[id]).includes("session.ts")) ?? Object.keys(manifest.node)[0]!;
  const form = new FormData();
  form.set("username", "qa.admin");
  form.set("password", PASSWORD);
  const forged = await fetch(`${BASE}/admin/sign-in`, { method: "POST", headers: { "Next-Action": actionId, Origin: "https://example.com", "x-forwarded-host": "localhost:3100" }, body: form, redirect: "manual" });
  check(forged.status >= 400 && !(forged.headers.get("set-cookie") ?? "").includes("hh_admin"), `P7-03 cross-site Server Action refused (${forged.status}, no session cookie)`);
}

/* P7-04 XSS payloads stay text */
{
  const payload = `<img src=x onerror="window.__xss=1">"><script>window.__xss=2</script>`;
  const [booking] = await db.select().from(s.bookingRequest).limit(1);
  const { ctx, page } = await signedIn("qa.admin");
  let dialog = false;
  page.on("dialog", (d) => { dialog = true; void d.dismiss(); });
  await page.goto(`${BASE}/admin/bookings/${booking!.id}`);
  await page.fill("textarea[name=body]", payload);
  await page.locator("form", { has: page.locator("textarea[name=body]") }).locator("button[type=submit]").click();
  await page.getByText(payload).first().waitFor({ timeout: 10000 });
  const executed = await page.evaluate(() => (window as unknown as { __xss?: number }).__xss);
  const injected = await page.locator("img[src=x]").count();
  check(!executed && !injected && !dialog, "P7-04 HTML and script in a staff note are shown as text, never run");
  // Site text with markup: escaped on the public page.
  const [ui] = await db.select().from(s.uiString).where(eq(s.uiString.key, "lead.title"));
  await db.update(s.uiString).set({ en: payload }).where(eq(s.uiString.key, "lead.title"));
  await fetch(`${BASE}/api/revalidate`, { method: "POST", headers: { authorization: `Bearer ${process.env.REVALIDATE_SECRET}`, "content-type": "application/json" }, body: JSON.stringify({ change: { type: "uiStrings" } }) });
  const pub = await ctx.newPage();
  await pub.goto(`${BASE}/en`, { waitUntil: "networkidle" });
  const pubExecuted = await pub.evaluate(() => (window as unknown as { __xss?: number }).__xss);
  check(!pubExecuted && (await pub.locator("img[src=x]").count()) === 0, "P7-04 markup in a site text is escaped on the public page");
  await db.update(s.uiString).set({ en: ui!.en }).where(eq(s.uiString.key, "lead.title"));
  await fetch(`${BASE}/api/revalidate`, { method: "POST", headers: { authorization: `Bearer ${process.env.REVALIDATE_SECRET}`, "content-type": "application/json" }, body: JSON.stringify({ change: { type: "uiStrings" } }) });
  await ctx.close();
}

/* P7-05 SQL injection attempts are harmless */
{
  const { ctx, page } = await signedIn("qa.admin");
  const probes = ["/en/journal/category/x'%20OR%201%3D1--", "/ar/techniques/%27%3BDROP%20TABLE%20booking_request--", "/en/journal/1'%20UNION%20SELECT%201--", "/api/availability?clinic=tanta'%20OR%20'1'%3D'1"];
  for (const p of probes) { const r = await fetch(`${BASE}${p}`); check(r.status < 500, `P7-05 ${p} → ${r.status}`); }
  for (const p of ["/admin/bookings?status=new'%20OR%201%3D1--&clinic=x'", "/admin/ui-strings?q=%27%20OR%201%3D1--", "/admin/bookings/1'%20OR%20'1'%3D'1"]) {
    const r = await page.request.get(`${BASE}${p}`);
    check(r.status() < 500, `P7-05 ${p} → ${r.status()}`);
  }
  const [{ count }] = (await pool.query("SELECT count(*)::int FROM booking_request")).rows;
  check(count > 0, "P7-05 tables intact");
  await ctx.close();
}

/* P7-06 abuse limits: availability API (60/min); booking and leads are covered by integration tests */
{
  let limited = 0;
  for (let i = 0; i < 65; i++) if ((await fetch(`${BASE}/api/availability?clinic=tanta`, { headers: { "x-real-ip": "203.0.113.250" } })).status === 429) limited++;
  check(limited >= 5, `P7-06 availability API rate-limited after 60 per minute (${limited} refused)`);
}

/* P7-07 clickjacking: the site cannot be framed */
{
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const msgs: string[] = [];
  page.on("console", (m) => msgs.push(m.text()));
  await page.setContent(`<iframe id="f" src="${BASE}/en" width="400" height="300"></iframe>`);
  await page.waitForTimeout(2500);
  const framedLoaded = await page.frames().some((f) => f.url().startsWith(BASE) && f.url() !== "about:blank");
  const refused = msgs.some((m) => /frame-ancestors|X-Frame-Options|Refused to (display|frame)/i.test(m));
  check(refused || !framedLoaded, "P7-07 framing the site is refused");
  await ctx.close();
}

/* P7-08 private patient photos */
{
  let [photo] = await db.select().from(s.media).where(eq(s.media.bucket, "private"));
  if (!photo) {
    const [ownerUser] = await db.select().from(s.user).where(eq(s.user.username, "qa.admin"));
    const p = (await loadPrincipal(db as never, ownerUser!.id))!;
    const jpg = await sharp({ create: { width: 30, height: 30, channels: 3, background: "#999" } }).jpeg().toBuffer();
    const res = await uploadMedia(db as never, { ...p, isOwner: true }, { bytes: new Uint8Array(jpg), altAr: "", altEn: "qa private", patientPhoto: true, consentDate: "2026-10-01" }, createStorage(storageFromEnv()));
    [photo] = await db.select().from(s.media).where(eq(s.media.id, res.ok ? res.id : ""));
  }
  const url = `${BASE}/admin/media/private/${photo!.id}`;
  check((await fetch(url)).status === 404, "P7-08 private photo: visitor gets 404");
  const lead = await signedIn("qa.lead-handler");
  check((await lead.page.request.get(url)).status() === 404, "P7-08 private photo: staff without the permission get 404");
  await lead.ctx.close();
  const admin = await signedIn("qa.admin");
  const r = await admin.page.request.get(url);
  check(r.status() === 200 && r.headers()["cache-control"]?.includes("no-store") === true, "P7-08 private photo: allowed staff get it, never cached");
  check(!(await (await fetch(`${process.env.MEDIA_URL}/${photo!.r2Key}`)).ok), "P7-08 private photo is not in the public bucket");
  await admin.ctx.close();
}

await browser.close();
await pool.end();
console.log(failures.length ? `\n${failures.length} failures` : "\nAll Phase 7 browser checks passed.");
process.exitCode = failures.length ? 1 : 0;
