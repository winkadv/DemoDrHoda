// In-page collector for the computed-style parity comparison (plan Section 11.3).
// `collectInPage` is serialized and run inside the browser via page.evaluate, so it
// must stay self-contained (no imports, no closures over module scope).

/**
 * @param {{ lang: "ar" | "en", keepCustomProps: string[], hookVocabulary: string[], roots?: string[] }} opts
 *   hookVocabulary: class names that exist in the reference; only these count as element hooks.
 *   roots: optional selectors; only these subtrees are collected (used by the Phase 1 spike).
 * @returns {{ lang: string, viewport: { w: number, h: number }, docHeight: number, entries: Record<string, object> }}
 */
export function collectInPage(opts) {
  const { lang, keepCustomProps, hookVocabulary, roots } = opts;
  const vocabulary = new Set(hookVocabulary);
  const inactiveLang = lang === "ar" ? "en" : "ar";
  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT", "TEMPLATE", "TITLE", "HEAD"]);
  // Classes that are language markers or JS state, never a component hook.
  const isHookClass = (c) => vocabulary.has(c) && c !== "en" && c !== "ar" && !c.startsWith("is-") && c !== "no-feature" && c !== "show" && c !== "empty" && c !== "on";

  const round = (n) => Math.round(n * 100) / 100;
  const hookCounts = new Map();
  const entries = {};
  const scrollX = window.scrollX, scrollY = window.scrollY;

  const styleOf = (el, pseudo) => {
    const cs = getComputedStyle(el, pseudo);
    if (pseudo && (cs.content === "none" || cs.content === "normal")) return null;
    const out = {};
    for (let i = 0; i < cs.length; i++) {
      const p = cs[i];
      if (p.startsWith("--") && !keepCustomProps.includes(p)) continue;
      out[p] = cs.getPropertyValue(p);
    }
    for (const p of keepCustomProps) {
      const v = cs.getPropertyValue(p);
      if (v) out[p] = v.trim();
    }
    return out;
  };

  const record = (el, key) => {
    const r = el.getBoundingClientRect();
    entries[key] = {
      tag: el.tagName.toLowerCase(),
      box: [round(r.x + scrollX), round(r.y + scrollY), round(r.width), round(r.height)],
      style: styleOf(el, null),
      before: styleOf(el, "::before"),
      after: styleOf(el, "::after"),
    };
  };

  const walk = (el, parentKey) => {
    const tagCounts = new Map();
    for (const child of el.children) {
      if (SKIP_TAGS.has(child.tagName)) continue;
      if (child.classList.contains(inactiveLang)) continue; // the other language is not part of this page
      if (child.closest("svg") && child.tagName.toLowerCase() !== "svg") continue; // svg internals: compare the svg box only
      const hook = [...child.classList].find(isHookClass);
      let key;
      if (hook) {
        const n = (hookCounts.get(hook) || 0) + 1;
        hookCounts.set(hook, n);
        key = `.${hook}#${n}`;
      } else {
        const tag = child.tagName.toLowerCase();
        const i = tagCounts.get(tag) || 0;
        tagCounts.set(tag, i + 1);
        key = `${parentKey} > ${tag}[${i}]`;
      }
      record(child, key);
      walk(child, key);
    }
  };

  if (roots && roots.length) {
    // Each root is recorded under its hook key, then walked; hook counters stay shared.
    const els = roots.flatMap((sel) => [...document.querySelectorAll(sel)]);
    els.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    for (const el of els) {
      const hook = [...el.classList].find(isHookClass) || el.tagName.toLowerCase();
      const n = (hookCounts.get(hook) || 0) + 1;
      hookCounts.set(hook, n);
      const key = `.${hook}#${n}`;
      record(el, key);
      walk(el, key);
    }
  } else {
    record(document.body, "body");
    walk(document.body, "body");
  }

  return {
    lang,
    viewport: { w: window.innerWidth, h: window.innerHeight },
    docHeight: document.documentElement.scrollHeight,
    entries,
  };
}

/** Custom properties that belong to the reference design (Tailwind's --tw-* are ignored). */
export const KEEP_CUSTOM_PROPS = [
  "--teal", "--sand", "--teal-deep", "--teal-ink", "--teal-70", "--teal-50", "--teal-15", "--teal-08",
  "--sand-soft", "--sand-mist", "--sand-deep", "--sand-60", "--sand-20",
  "--ease", "--pad", "--pos", "--strike", "--z",
];

/** Every class name used by the reference (static markup, JS templates, data-*-class). */
export function referenceClassVocabulary(html) {
  const names = new Set();
  for (const m of html.matchAll(/\b(?:class|data-(?:day|time|empty)-class)="([^"]*)"/g)) {
    // JS templates contain ${...} placeholders; keep only literal class tokens.
    for (const c of m[1].replace(/\$\{[^}]*\}/g, " ").split(/\s+/)) if (/^[a-z][\w-]*$/i.test(c)) names.add(c);
  }
  return [...names].sort();
}
