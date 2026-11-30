import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { collectInPage, KEEP_CUSTOM_PROPS } from "./collect.mjs";
import { compareCaptures } from "./compare.mjs";

const fixture = (extraCss = "") => `<!doctype html><html lang="en"><head><style>
  body { margin: 0; font-family: sans-serif; }
  .card { margin: 10px; width: 200px; height: 50px; color: rgb(0, 90, 84); position: relative; }
  .card::after { content: ""; position: absolute; left: 0; bottom: 0; width: 100px; height: 1px; background: red; }
  ${extraCss}
</style></head><body>
  <div class="card"><span class="en">Hello</span><span class="ar">مرحبا</span><b>x</b></div>
  <div class="card"><span>two</span></div>
</body></html>`;

let browser, page;
const capture = async (html) => {
  await page.setContent(html);
  return page.evaluate(collectInPage, { lang: "en", keepCustomProps: KEEP_CUSTOM_PROPS, hookVocabulary: ["card"] });
};

before(async () => { browser = await chromium.launch(); page = await browser.newPage(); });
after(async () => { await browser.close(); });

test("identical pages compare clean and capture is stable", async () => {
  const a = await capture(fixture());
  const b = await capture(fixture());
  const r = compareCaptures(a, b);
  assert.equal(r.diffs.length, 0);
  assert.equal(r.missing.length + r.extra.length, 0);
});

test("keys use class hooks with occurrence index and skip the inactive language", async () => {
  const a = await capture(fixture());
  assert.ok(a.entries[".card#1"]);
  assert.ok(a.entries[".card#2"]);
  assert.ok(a.entries[".card#1 > span[0]"], "active-language span keyed relative to its hook");
  assert.equal(Object.keys(a.entries).filter((k) => k.startsWith(".card#1 > span")).length, 1, "inactive .ar span skipped");
});

test("a 1px move is detected", async () => {
  const a = await capture(fixture());
  const b = await capture(fixture(".card { margin-top: 11px; }"));
  assert.ok(compareCaptures(a, b).diffs.some((d) => d.prop === "(box)"));
});

test("a 1-unit color change is detected", async () => {
  const a = await capture(fixture());
  const b = await capture(fixture(".card { color: rgb(0, 90, 85); }"));
  assert.ok(compareCaptures(a, b).diffs.some((d) => d.prop === "color"));
});

test("an ::after width change is detected", async () => {
  const a = await capture(fixture());
  const b = await capture(fixture(".card::after { width: 101px; }"));
  assert.ok(compareCaptures(a, b).diffs.some((d) => d.where === "::after" && d.prop === "width"));
});

test("allowlist suppresses only the documented element and property", async () => {
  const a = await capture(fixture());
  const b = await capture(fixture(".card:first-child { color: rgb(0, 90, 85); }"));
  const otherProp = compareCaptures(a, b, { allowlist: [{ key: ".card#1", prop: "height" }] });
  assert.ok(otherProp.diffs.length > 0, "allowlisting another property must not hide the change");
  const otherElement = compareCaptures(a, b, { allowlist: [{ key: ".card#2", prop: "*" }] });
  assert.ok(otherElement.diffs.length > 0, "allowlisting another element must not hide the change");
  const targeted = compareCaptures(a, b, { allowlist: [{ key: ".card#1", prop: "*" }, { key: ".card#1 > span[0]", prop: "*" }, { key: ".card#1 > b[0]", prop: "*" }] });
  assert.equal(targeted.diffs.length, 0, JSON.stringify(targeted.diffs.slice(0, 3)));
});
