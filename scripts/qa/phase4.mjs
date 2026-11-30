// Phase 4 browser scenarios (plan 12, Phase 4 gate). LOCAL ONLY: writes test rows to the local DB.
// Usage: node --env-file=.env scripts/qa/phase4.mjs [--base http://localhost:3100]
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import pg from "pg";
import { chromium } from "playwright";

const { values } = parseArgs({ options: { base: { type: "string", default: "http://localhost:3100" } } });
const BASE = values.base;
if (!/@localhost[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("Refusing: DATABASE_URL must point to localhost");

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const browser = await chromium.launch();
const failures = [];
const check = (ok, label) => { console.log(`${ok ? "ok  " : "FAIL"} ${label}`); if (!ok) failures.push(label); };
const contacts = (mode) => execFileSync("npx", ["tsx", "scripts/qa/set-contacts.ts", `--${mode}`, "--base", BASE], { stdio: "pipe", shell: true, env: process.env });
const revalidate = (change) => fetch(`${BASE}/api/revalidate`, { method: "POST", headers: { authorization: `Bearer ${process.env.REVALIDATE_SECRET}`, "content-type": "application/json" }, body: JSON.stringify({ change }) });

async function newPage(width = 1280, height = 900) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  return { page, context, errors };
}

/** Steps 1-5 of the booking flow inside `scope` (overlay or inline). Returns the shown reference. */
async function completeBooking(page, scope, { clinic = "tanta", technique = "less", fromStep = 1, phone }) {
  const root = page.locator(scope);
  if (fromStep <= 1) { await root.locator(`[data-pick="clinic"][data-value="${clinic}"]`).click(); await root.locator("[data-next]").click(); }
  if (fromStep <= 2) { await root.locator(`[data-pick="technique"][data-value="${technique}"]`).click(); await root.locator("[data-next]").click(); }
  await root.locator("[data-step='3'].is-current .c1-day").first().click();
  await root.locator("[data-next]").click();
  await root.locator("[data-step='4'] input[inputmode='numeric']").fill("34");
  await root.locator("[data-cond='diabetes']").click();
  await root.locator("[data-c1-consent]").check();
  await root.locator("[data-next]").click();
  await root.locator("[data-step='5'] input[name='name']").fill("Test Patient");
  await root.locator("[data-step='5'] input[name='phone']").fill(phone);
  await page.waitForTimeout(2100); // the server ignores submissions faster than a person (plan 10.2)
  await root.locator("[data-submit]").click();
  await root.locator("[data-success] [data-ref]").filter({ hasText: /HH-/ }).waitFor({ timeout: 15000 });
  return (await root.locator("[data-success] [data-ref]").textContent()).trim();
}

const rowFor = async (ref) => (await db.query("SELECT b.status, b.source, b.requested_date::text AS date, b.phone_enc, (SELECT count(*)::int FROM booking_status_event e WHERE e.booking_id = b.id) AS events FROM booking_request b WHERE ref = $1", [ref])).rows[0];
const uniquePhone = () => `0128${String(Date.now()).slice(-7)}`;

contacts("fill");

/* P4-07: booking request end to end in both languages (overlay) */
for (const [locale, width] of [["en", 1280], ["ar", 375]]) {
  const { page, context, errors } = await newPage(width);
  await page.goto(`${BASE}/${locale}`, { waitUntil: "networkidle" });
  await page.locator(".c1-sig__cta [data-book]").click();
  const ref = await completeBooking(page, "[data-c1-cc]", { phone: uniquePhone() });
  const row = await rowFor(ref);
  check(row?.status === "new" && row.events === 1 && row.source === "overlay", `P4-07 ${locale}@${width}: ${ref} stored with status new, one status event, source overlay`);
  check(row && !row.phone_enc.includes("0128"), `P4-07 ${locale}: phone stored encrypted`);
  const wa = await page.locator("[data-c1-wa-confirm]").getAttribute("href");
  const ics = decodeURIComponent((await page.locator("[data-c1-ics]").getAttribute("href")) ?? "");
  check(wa.startsWith("https://wa.me/201000000002?text=") && decodeURIComponent(wa).includes(ref) && !/\d{1,2}:\d{2}/.test(decodeURIComponent(wa)), `P4-07 ${locale}: WhatsApp link has the number, the ref and no time`);
  check(ics.includes(`DTSTART;VALUE=DATE:${row.date.replaceAll("-", "")}`) && ics.includes("DESCRIPTION:") && ics.includes(ref) && ics.includes("+201200000001"), `P4-07 ${locale}: calendar file is all-day with the ref and the phone`);
  check(errors.length === 0, `P4-07 ${locale}: zero console errors ${errors.join(" | ")}`);
  await context.close();
}

/* P4-03: /book page, indexable, deep link preselects clinic and technique, inline flow works */
for (const locale of ["ar", "en"]) {
  const { page, context, errors } = await newPage(1280);
  const res = await page.goto(`${BASE}/${locale}/book?clinic=tanta&technique=less`, { waitUntil: "networkidle" });
  const robots = await page.locator('meta[name="robots"]').getAttribute("content");
  check(res.status() === 200 && /index/.test(robots) && !/noindex/.test(robots), `P4-03 ${locale}: /book is 200 and indexable (${robots})`);
  check(await page.locator("[data-c1-book-inline] [data-step='3'].is-current").isVisible(), `P4-03 ${locale}: deep link opens on the day step`);
  check((await page.locator("[data-c1-cc]").count()) === 0 && (await page.locator("#bk-name").count()) === 1, `P4-03 ${locale}: no overlay on /book, inline field ids are unique`);
  const ref = await completeBooking(page, "[data-c1-book-inline]", { fromStep: 3, phone: uniquePhone() });
  const row = await rowFor(ref);
  check(row?.source === "book_page" && row.status === "new", `P4-03 ${locale}: ${ref} stored with source book_page`);
  check(errors.length === 0, `P4-03 ${locale}: zero console errors ${errors.join(" | ")}`);
  await context.close();
}

/* Quiz → booking records source "quiz" */
{
  const { page, context, errors } = await newPage(1280);
  await page.goto(`${BASE}/en/techniques/which-elite-suits-me`, { waitUntil: "networkidle" });
  for (let i = 0; i < 5; i++) await page.locator(".c1-qopt").first().click();
  await page.locator(".c1-quiz [data-book]").click();
  const ref = await completeBooking(page, "[data-c1-cc]", { fromStep: 1, phone: uniquePhone() }).catch(async () => {
    // The quiz preselects the technique; the overlay then opens on step 1 (clinic) and skips step 2.
    return null;
  });
  if (ref) check((await rowFor(ref))?.source === "quiz", `quiz: ${ref} stored with source quiz`);
  else check(false, "quiz: booking from the quiz result completed");
  check(errors.length === 0, `quiz: zero console errors ${errors.join(" | ")}`);
  await context.close();
}

/* P4-08 (v0.6): "leave your number" from the homepage footer block, both languages */
for (const locale of ["en", "ar"]) {
  const { page, context, errors } = await newPage(1280);
  await page.goto(`${BASE}/${locale}`, { waitUntil: "networkidle" });
  const form = page.locator("[data-c1-news]");
  const msg = form.locator(".c1-news__msg");
  const consent = await msg.textContent();
  check(!!consent && (await form.locator("input[name='phone'][type='tel']").count()) === 1 && (await form.locator("input[type='email']").count()) === 0, `P4-08 ${locale}: phone field and consent note ("${consent}")`);
  await page.waitForTimeout(1600);
  for (const [value, key] of [["0100 111", "short"], ["0100 111 2222 333", "long"]]) {
    await form.locator("input[name='phone']").fill(value);
    await form.locator("button[type='submit']").click();
    const text = await msg.textContent();
    const cls = await msg.getAttribute("class");
    check(/\berr\b/.test(cls) && (key === "short" ? /too short|ناقص/.test(text) : /too long|زيادة/.test(text)) && text !== consent, `P4-08 ${locale}: friendly too-${key} message ("${text}")`);
  }
  const phone = `0127${String(Date.now()).slice(-7)}`;
  const before = (await db.query("SELECT count(*)::int AS n FROM phone_lead")).rows[0].n;
  await form.locator("input[name='phone']").fill(locale === "ar" ? phone.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]) : phone);
  await form.locator("button[type='submit']").click();
  await page.waitForFunction(() => !document.querySelector(".c1-news__msg").classList.contains("err") && document.querySelector(".c1-news__msg").textContent !== document.querySelector(".c1-news__msg").dataset.consent, null, { timeout: 10000 });
  const rows = (await db.query("SELECT status, locale, page_path, phone_enc FROM phone_lead ORDER BY created_at DESC LIMIT 1")).rows;
  const after = (await db.query("SELECT count(*)::int AS n FROM phone_lead")).rows[0].n;
  check(after === before + 1 && rows[0].status === "new" && rows[0].locale === locale && rows[0].page_path === `/${locale}` && !rows[0].phone_enc.includes(phone.slice(1)), `P4-08 ${locale}: lead stored as New, encrypted, with language and page`);
  check(await form.locator("input[name='phone']").inputValue() === "", `P4-08 ${locale}: field cleared after success ("${await msg.textContent()}")`);
  check(errors.length === 0, `P4-08 ${locale}: zero console errors ${errors.join(" | ")}`);
  await context.close();
}

/* P4-12: contacts filled vs empty */
async function contactState(path) {
  const { page, context, errors } = await newPage(1280);
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  const s = await page.evaluate(() => ({
    fab: document.querySelectorAll(".c1-wa").length,
    tel: document.querySelectorAll('a[href^="tel:"]').length,
    wa: [...document.querySelectorAll('a[href*="wa.me"]')].map((a) => a.getAttribute("href")),
    socials: document.querySelectorAll(".c1-foot__bottom nav a").length,
    hash: [...document.querySelectorAll("a[href='#']")].length,
    jsonPhone: [...document.querySelectorAll('script[type="application/ld+json"]')].some((s) => s.textContent.includes('"telephone"')),
    sameAs: [...document.querySelectorAll('script[type="application/ld+json"]')].some((s) => s.textContent.includes('"sameAs"')),
  }));
  await context.close();
  return { ...s, errors };
}
{
  const filled = await contactState("/ar");
  check(filled.fab === 1 && filled.tel === 1 && filled.wa.length === 3 && filled.socials === 4 && filled.jsonPhone && filled.sameAs, `P4-12 filled: WhatsApp button, call link, 3 WhatsApp links, 4 socials, JSON-LD phone and sameAs (${JSON.stringify(filled)})`);
  contacts("clear");
  for (const path of ["/ar", "/en/clinics/tanta", "/en/book"]) {
    const empty = await contactState(path);
    check(empty.fab === 0 && empty.tel === 0 && empty.wa.length === 0 && empty.socials === 0 && empty.hash === 0 && !empty.jsonPhone && empty.errors.length === 0, `P4-12 empty ${path}: nothing rendered, no placeholders (${JSON.stringify(empty)})`);
  }
}

/* P4-09: stored redirect for an old slug; P4-06: missing translation falls back to the parent */
{
  const from = `/en/techniques/elite-old-${Date.now()}`;
  await db.query("INSERT INTO redirect (id, from_path, to_path, status) VALUES (gen_random_uuid(), $1, '/en/techniques/elite-plus', 301)", [from]);
  await revalidate({ type: "redirects" });
  const res = await fetch(`${BASE}${from}`, { redirect: "manual" });
  check([301, 308].includes(res.status) && res.headers.get("location")?.endsWith("/en/techniques/elite-plus"), `P4-09: old slug answers ${res.status} → ${res.headers.get("location")}`);
  // Leave nothing active behind: archive (never delete, plan 10.1).
  await db.query("UPDATE redirect SET archived_at = now(), archived_by = 'qa' WHERE from_path = $1", [from]);
  await revalidate({ type: "redirects" });
}

/* P4-02: language switch keeps the technique and the clinic */
for (const path of ["/en/techniques/elite-less", "/en/clinics/tanta", "/en/about", "/en/results"]) {
  const { page, context, errors } = await newPage(1280);
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  await page.locator('[data-set-lang="ar"]').click();
  await page.waitForURL((u) => u.pathname.startsWith("/ar/"));
  check(new URL(page.url()).pathname === path.replace("/en/", "/ar/"), `P4-02 switch ${path} → ${new URL(page.url()).pathname}`);
  check(errors.length === 0, `P4-02 ${path}: zero console errors`);
  await context.close();
}

/* P4-11: the pages share the homepage content; "See all results" goes to /results */
{
  const { page, context } = await newPage(1280);
  await page.goto(`${BASE}/en`, { waitUntil: "networkidle" });
  const home = await page.evaluate(() => ({ about: document.querySelector("#c1-about h2")?.textContent, process: document.querySelector("#c1-process h2")?.textContent, steps: document.querySelectorAll(".c1-pstep").length, all: document.querySelector(".c1-reviews a")?.getAttribute("href") }));
  check(home.all === "/en/results", `P4-11 "See all results" → ${home.all}`);
  await page.goto(`${BASE}/en/about`, { waitUntil: "networkidle" });
  check((await page.locator("#c1-about h2").textContent()) === home.about, "P4-11 /about renders the homepage About section");
  await page.goto(`${BASE}/en/process`, { waitUntil: "networkidle" });
  check((await page.locator("#c1-process h2").textContent()) === home.process && (await page.locator(".c1-pstep").count()) === home.steps, "P4-11 /process renders the same steps");
  await context.close();
  const xml = await (await fetch(`${BASE}/sitemap.xml`)).text();
  const has = (p) => xml.includes(`<loc>${process.env.SITE_URL}${p}</loc>`);
  check(["/ar/results", "/en/results", "/ar/about", "/en/about", "/ar/process", "/en/process", "/en/book", "/en/techniques/compare", "/en/techniques/which-elite-suits-me", "/en/clinics/tanta", "/ar/medical-disclaimer"].every(has), "P4-11 sitemap lists the new pages");
  check(!has("/en/privacy"), "P4-11 sitemap leaves out the privacy placeholder");
}

await browser.close();
await db.end();
console.log(failures.length ? `\n${failures.length} failures` : "\nAll Phase 4 scenarios passed.");
process.exitCode = failures.length ? 1 : 0;
