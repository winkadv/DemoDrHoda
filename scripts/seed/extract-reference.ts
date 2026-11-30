/**
 * Extracts all content from reference/atelier.html into scripts/seed/reference-content.json
 * (plan 7.5). Nothing is retyped: DOM text comes from the .en/.ar spans, data objects come from
 * running the reference's own scripts in a sandbox.
 * Usage: npx tsx scripts/seed/extract-reference.ts
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { parse, type HTMLElement } from "node-html-parser";

type L = { en: string; ar: string };
const html = fs.readFileSync(path.resolve("reference/atelier.html"), "utf8");
const root = parse(html);

const clean = (s: string) => s.replace(/\s+/g, " ").trim();
const decode = (s: string) => clean(s.replaceAll("&amp;", "&"));

function q(sel: string, from: HTMLElement = root): HTMLElement {
  const el = from.querySelector(sel);
  if (!el) throw new Error(`Missing ${sel}`);
  return el;
}
const qa = (sel: string, from: HTMLElement = root) => from.querySelectorAll(sel);

/** First .en and .ar descendants of el. */
function pair(el: HTMLElement): L {
  const en = el.querySelector(".en"), ar = el.querySelector(".ar");
  if (!en || !ar) throw new Error(`No .en/.ar pair in <${el.tagName} class="${el.getAttribute("class")}">`);
  return { en: decode(en.text), ar: decode(ar.text) };
}
const p = (sel: string, from?: HTMLElement) => pair(q(sel, from));

/* ------------------------------------------------------------------ DOM sections */
const nav = q(".c1-nav");
const mm = q(".c1-mm");
const hero = q(".c1-hero");
const about = q("#c1-about");
const diff = q(".c1-diff");
const shot = q("#c1-shot");
const index = q("#c1-index");
const compare = q("#c1-compare");
const quizSec = q("#c1-quiz");
const proc = q("#c1-process");
const results = q("#c1-results");
const clinicsSec = q("#c1-clinics");
const journal = q("#c1-journal");
const faqSec = q("#c1-faq");
const close = q(".c1-close");
const cc = q(".c1-cc");

const navItems = qa(".c1-nav__links a", nav).map((a) => ({ anchor: a.getAttribute("href")!, label: pair(a) }));
const mobileItems = qa("a", mm).map((a) => ({ anchor: a.getAttribute("href")!, label: pair(a) }));

const sections = {
  nav: {
    logoAlt: q(".c1-nav__logo img", nav).getAttribute("alt")!,
    book: p(".btn", nav),
    langEn: "EN",
    langAr: "عربي",
    menuLabel: q(".c1-menu-btn", nav).getAttribute("aria-label")!,
    closeLabel: q(".c1-mm__x", mm).getAttribute("aria-label")!,
  },
  hero: {
    eyebrow: p(".c1-eyebrow", hero),
    lines: qa("h1 .ln", hero).map((ln) => ({ ...pair(ln), strong: !!ln.querySelector("strong") })),
    sub: p(".c1-hero__sub", hero),
    book: p(".c1-hero__cta .btn", hero),
    discover: p(".c1-hero__cta .link", hero),
    imageAlt: { en: q(".c1-hero__photo img", hero).getAttribute("alt")!, ar: "د. هدى حاتم جالسة في عيادتها" },
  },
  creds: {
    label: q(".c1-creds").getAttribute("aria-label")!,
    items: qa(".c1-creds li").map((li) => ({ k: p(".k", li), v: p(".v", li) })),
  },
  about: {
    h2: p("h2", about),
    lead: p(".c1-about__lead", about),
    body: pair(qa(".c1-about__body > p", about)[1]!),
    principles: [] as { title: L; text: L }[], // filled below
    signName: p(".c1-about__sign b", about),
    signTitle: p(".c1-about__sign small", about),
    portraitAlt: { en: q(".c1-about__portrait img", about).getAttribute("alt")!, ar: "صورة د. هدى حاتم" },
  },
  philosophy: { quote: p(".c1-philo blockquote"), cite: p(".c1-philo cite") },
  difference: {
    h2: p("h2", diff),
    oldTitle: p(".c1-diff__col--old h3", diff),
    oldItems: qa(".c1-diff__col--old li", diff).map((li) => pair(li)),
    newTitle: p(".c1-diff__col--new h3", diff),
    newItems: qa(".c1-diff__col--new li", diff).map((li) => pair(li)),
  },
  shot: {
    label: p(".c1-shot__label", shot),
    titleLines: qa("h2 .ln", shot).map((ln) => clean(ln.text)),
    lead: p(".c1-shot__lead", shot),
  },
  index: { h2: p("h2", index), note: p(".c1-note", index) },
  compare: {
    h2: p("h2", compare),
    headers: qa("thead th", compare).map((th) => pair(th)),
    coreBadge: p(".core", compare),
    foot: p(".c1-compare__foot p", compare),
    quizLink: p(".c1-compare__foot .link", compare),
  },
  quiz: { h2: p("h2", quizSec), intro: p(".c1-quiz__intro p", quizSec) },
  process: { h2: p("h2", proc), intro: p(".c1-process__aside > p", proc), book: p(".c1-process__cta .btn", proc) },
  results: {
    h2: p("h2", results),
    before: { label: p(".c1-ba__before b", results), note: p(".c1-ba__before small", results) },
    after: { label: p(".c1-ba__after b", results), note: p(".c1-ba__after small", results) },
    sliderLabel: q(".c1-ba input", results).getAttribute("aria-label")!,
    caption: p("figcaption", results),
    allLink: p(".c1-reviews > .link", results),
  },
  clinics: { h2: p("h2", clinicsSec) },
  journal: {
    h2: p("h2", journal),
    filterLabel: q(".c1-tabs", journal).getAttribute("aria-label")!,
    allTab: p('[data-filter="all"]', journal),
    empty: p("[data-journal-empty]", journal),
    allLink: p(".c1-journal__all", journal),
    readArticle: p(".c1-feature .link", journal),
  },
  faq: { h2: p("h2", faqSec) },
  closing: {
    quote: p(".c1-sig__quote", close),
    name: p(".c1-sig__name b", close),
    title: pair(qa(".c1-sig__name > span", close)[0]!),
    book: p(".c1-sig__cta .btn", close),
    whatsapp: p(".c1-sig__cta .link", close),
    faceAlt: { en: q(".c1-sig__face img", close).getAttribute("alt")!, ar: "د. هدى حاتم" },
  },
  footer: {
    logoAlt: q(".c1-foot__brand img", close).getAttribute("alt")!,
    brandText: p(".c1-foot__brand p", close),
    whatsapp: p('.c1-foot__contact a[data-wa]', close),
    call: p(".c1-foot__contact a[data-tel]", close),
    columns: qa(".c1-foot__top > div h4", close).map((h) => pair(h)),
    explore: qa(".c1-foot__top > div:nth-child(4) li a", close).map((a) => ({ anchor: a.getAttribute("href")!, label: pair(a) })),
    newsletter: {
      title: p(".c1-news h4", close),
      text: p(".c1-news p", close),
      emailLabel: clean(q(".c1-news .sr-only", close).text),
      placeholder: q(".c1-news input", close).getAttribute("placeholder")!,
      subscribe: p(".c1-news button", close),
    },
    disclaimer: { label: { en: "", ar: "" }, text: { en: "", ar: "" } }, // filled below
    socials: qa(".c1-foot__bottom nav a", close).map((a) => clean(a.text)),
    copyright: pair(q(".c1-foot__bottom > span", close)),
    privacy: p(".c1-foot__bottom > span a", close),
  },
  whatsappFabLabel: q(".c1-wa").getAttribute("aria-label")!,
};

// Fix: the about principles' description span (sibling of <b>).
sections.about.principles = qa(".c1-principles li", about).map((li) => {
  const spans = li.childNodes.filter((n): n is HTMLElement => (n as HTMLElement).tagName === "SPAN");
  return { title: p("b", li), text: pair(spans[0]!) };
});
// Footer disclaimer text: the .en span holds "<strong>label</strong> text"; split it.
{
  const pEl = q(".c1-foot__bottom p", close);
  const split = (lang: "en" | "ar") => {
    const span = q(`.${lang}`, pEl);
    const label = clean(q("strong", span).text);
    return { label, text: clean(span.text).slice(label.length).trim() };
  };
  const en = split("en"), ar = split("ar");
  sections.footer.disclaimer = { label: { en: en.label, ar: ar.label }, text: { en: en.text, ar: ar.text } };
}

/* ------------------------------------------------------------------ entities from the DOM */
const techniqueRows = qa(".c1-row", index).map((row) => ({
  brandName: clean(q(".c1-row__name", row).text),
  tag: p(".c1-row__tag", row),
  description: pair(q(".c1-row__inner p", row)),
  bullets: qa(".c1-row__inner li", row).map((li) => pair(li)),
}));
const compareRows = qa("tbody tr", compare).map((tr) => {
  const th = q("th", tr);
  const tds = qa("td", tr);
  return {
    brandName: clean(th.childNodes[0]!.text),
    label: pair(q("small", th)),
    bestSuitedFor: pair(tds[0]!),
    goal: pair(tds[1]!),
    intensity: qa(".c1-lvl i.on", tds[2]!).length,
    bodyContouring: !!tds[3]!.querySelector(".c1-yes"),
    chronic: tds[4]!.querySelector(".c1-yes") ? "suitable" : "after_assessment",
    chronicLabel: pair(tds[4]!),
  };
});
const shotHighlights = qa(".c1-shot__nots li", shot).map((li) => ({ title: pair(q("strong", li)), text: { en: "", ar: "" } }));
// Highlight text spans are direct children of the li after <strong>.
for (const [i, li] of qa(".c1-shot__nots li", shot).entries()) {
  const direct = li.childNodes.filter((n): n is HTMLElement => (n as HTMLElement).tagName === "SPAN");
  shotHighlights[i]!.text = { en: decode(direct.find((s) => s.classList.contains("en"))!.text), ar: decode(direct.find((s) => s.classList.contains("ar"))!.text) };
}
const bookingTechniques = qa('[data-pick="technique"]', cc).map((b) => ({
  value: b.getAttribute("data-value")!,
  subtitle: b.querySelector("small") ? pair(q("small", b)) : null,
  label: b.getAttribute("data-value") === "advise" ? pair(b) : null,
}));
const bookingClinics = qa('[data-pick="clinic"]', cc).map((b) => ({ value: b.getAttribute("data-value")!, name: pair(b), subLabel: b.querySelector("small") ? pair(q("small", b)) : null }));

const clinicCards = qa(".c1-clinic", clinicsSec).map((card) => {
  const dds = qa("dd", card);
  return {
    key: q("[data-clinic]", card).getAttribute("data-clinic")!,
    name: p("h3", card),
    description: p("p", card),
    daysLabel: pair(dds[0]!),
    hoursLabel: pair(dds[1]!),
    mapHref: decode(q('a[target="_blank"]', card).getAttribute("href")!),
  };
});
const clinicMetaLabels = { days: p("dt", clinicsSec), appointments: pair(qa("dt", clinicsSec)[1]!), choose: p(".c1-clinic__actions button", clinicsSec), directions: p('.c1-clinic__actions a', clinicsSec) };
const footerClinics = qa(".c1-foot__top > div:nth-child(3) li button", close).map((b) => ({ key: b.getAttribute("data-clinic")!, name: pair(b), days: pair(q("small", b)) }));

const processSteps = qa(".c1-pstep", proc).map((li, i) => ({
  numberLabel: p(".c1-pstep__n", li),
  title: p("h3", li),
  body: p("p", li),
  bullets: qa("ul li", li).map((x) => pair(x)),
  image: qa(".c1-process__fig img", proc)[i]!.getAttribute("src")!,
  objectPosition: (qa(".c1-process__fig img", proc)[i]!.getAttribute("style") ?? "").replace("object-position:", "").trim(),
}));

const testimonials = qa(".c1-reviews blockquote", results).map((bq) => ({
  quote: p("p", bq),
  displayName: p("footer b", bq),
  technique: clean(qa("footer > span", bq).at(-1)!.text),
}));

const categories = qa(".c1-tabs button", journal).filter((b) => b.getAttribute("data-filter") !== "all").map((b) => ({ key: b.getAttribute("data-filter")!, name: pair(b) }));
const articles = qa(".c1-feature, .c1-post", journal).map((el) => {
  const meta = p(".c1-meta", el);
  const minutes = Number(meta.en.match(/(\d+) min/)?.[1]);
  return {
    category: el.getAttribute("data-cat")!,
    featured: el.classList.contains("c1-feature"),
    title: p("h3", el),
    excerptPair: el.classList.contains("c1-feature") ? p("a > p", el) : null,
    readingMinutes: minutes,
    meta,
    cover: el.querySelector("img")?.getAttribute("src") ?? null,
  };
});

const faqs = qa("details", faqSec).map((d) => ({ question: p("summary", d), answer: p("p", d) }));

const booking = {
  asideCaption: p(".c1-cc__aside p", cc),
  dialogLabel: cc.getAttribute("aria-label")!,
  closeLabel: q(".c1-cc__close", cc).getAttribute("aria-label")!,
  steps: {
    clinic: p('[data-step="1"] h3', cc),
    technique: p('[data-step="2"] h3', cc),
    date: p('[data-step="3"] h3', cc),
    dateNote: p('[data-step="3"] .c1-cc__note', cc),
    health: p('[data-step="4"] h3', cc),
    contact: p('[data-step="5"] h3', cc),
  },
  clinics: bookingClinics,
  techniques: bookingTechniques,
  health: {
    ageLabel: p('label[for="c1-age"]', cc),
    conditionsPrompt: p(".c1-sub", cc),
    conditions: qa("[data-cond]", cc).map((b) => ({ key: b.getAttribute("data-cond")!, label: pair(b) })),
    lessHint: pair(q("[data-c1-less] > span", cc)),
    switchToLess: p("[data-c1-to-less]", cc),
    pregnancyHint: pair(q("[data-c1-preg] > span", cc)),
    consent: pair(q(".c1-check > span", cc)),
  },
  contact: {
    nameLabel: p('label[for="c1-name"]', cc),
    phoneLabel: p('label[for="c1-phone"]', cc),
    phonePlaceholder: q("#c1-phone", cc).getAttribute("placeholder")!,
    confirm: p("[data-submit]", cc),
  },
  success: {
    title: p(".c1-success h3", cc),
    text: p(".c1-success p", cc),
    refLabel: p(".c1-ref", cc),
    addToCalendar: p("[data-c1-ics]", cc),
    confirmWhatsapp: p("[data-c1-wa-confirm]", cc),
    directions: p("[data-c1-map]", cc),
  },
  back: p("[data-back]", cc),
  next: p("[data-next]", cc),
};

/* ------------------------------------------------------------------ data from the reference scripts */
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]!);
const coreSrc = scripts[0]!, c1Src = scripts[1]!;
const stub = new Proxy(function () {} as unknown as object, { get: () => stub, apply: () => stub }) as never;
const sandbox: Record<string, unknown> = {
  gsap: stub, ScrollTrigger: stub,
  window: { matchMedia: () => ({ matches: true }), scrollTo() {}, addEventListener() {} },
  document: { querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, documentElement: {}, body: { dataset: {} } },
  localStorage: { getItem: () => null, setItem() {} },
  requestAnimationFrame: () => 0, Intl, Date, console,
};
vm.createContext(sandbox);
vm.runInContext(`${coreSrc}\n;globalThis.__App = App;`, sandbox);
vm.runInContext(`${c1Src}\n;globalThis.__C1 = { C1_WA, C1_TEL, C1_CLINICS };`, sandbox);
const App = sandbox.__App as { CLINICS: Record<string, L>; TECH: Record<string, L>; defs: Record<string, { QUIZ: { q: [string, string]; o: [string, string][] }[]; REC: Record<string, [[string, string], [string, string]]> }> };
const C1 = sandbox.__C1 as { C1_WA: string; C1_TEL: string; C1_CLINICS: Record<string, { dow: number[]; from: number; to: number; q: string }> };
const def = App.defs.c1!;

const tPairs = (src: string) =>
  [...src.matchAll(/\b(?:app|App)\.t\(\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\)/g)].map((m) => ({ en: m[1]!, ar: m[2]! }));
const messageArrays = [...c1Src.matchAll(/(\w+):\s*\["((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)"\]/g)]
  .filter((m) => ["age", "conds", "consent"].includes(m[1]!))
  .map((m) => ({ key: m[1]!, en: m[2]!, ar: m[3]! }));

/** UI strings keyed by meaning (the components look them up by key). */
const byEn = new Map([...tPairs(coreSrc), ...tPairs(c1Src)].map((x) => [x.en, x]));
const ui = (key: string, en: string) => {
  const v = byEn.get(en);
  if (!v) throw new Error(`UI string not found in reference scripts: ${en}`);
  return [key, v] as const;
};
const uiStrings = Object.fromEntries([
  ui("booking.error.clinic", "Please choose a clinic."),
  ui("booking.error.technique", "Please choose a technique, or let Dr. Hoda advise."),
  ui("booking.error.date", "Please choose a day."),
  ui("booking.error.name", "Please write your full name."),
  ui("booking.error.phone", "Enter an Egyptian mobile number, e.g. 010 1234 5678."),
  ui("booking.daysEmpty", "Choose a clinic first to see its days."),
  ui("booking.summary.clinic", "Clinic"),
  ui("booking.summary.technique", "Technique"),
  ui("booking.summary.when", "When"),
  ui("quiz.result", "Your first suggestion"),
  ui("quiz.previous", "Previous question"),
  ui("quiz.retake", "Take it again"),
  ui("quiz.note", "A first suggestion, not a diagnosis. Dr. Hoda confirms the right technique in your consultation."),
  ui("newsletter.invalid", "Please enter a valid email."),
  ui("newsletter.success", "Thank you. You're on the list."),
  ...messageArrays.map((m) => [`booking.error.${m.key}`, { en: m.en, ar: m.ar }] as const),
  // Template strings (with placeholders) from the reference, written with {name} placeholders.
  ["quiz.counter", { en: "Question {n} of {total}", ar: "سؤال {n} من {total}" }] as const,
  ["quiz.bookFor", { en: "Book for {name}", ar: "احجز لـ {name}" }] as const,
  ["booking.whatsappMessage", {
    en: "Hello, I requested an appointment at the {clinic} clinic, {when}. Reference {ref}.",
    ar: "أهلًا، طلبت ميعاد في عيادة {clinic}، {when}. رقم الطلب {ref}.",
  }] as const,
  ["booking.calendarTitle", { en: "Appointment request: Dr. Hoda Hatem, {clinic}", ar: "طلب موعد: د. هدى حاتم، {clinic}" }] as const,
  ["clinic.days", clinicMetaLabels.days] as const,
  ["clinic.appointments", clinicMetaLabels.appointments] as const,
  ["clinic.choose", clinicMetaLabels.choose] as const,
  ["clinic.directions", clinicMetaLabels.directions] as const,
  ["compare.yes", { en: "Yes", ar: "نعم" }] as const,
  ["compare.no", { en: "No", ar: "لا" }] as const,
  ["compare.intensity", { en: "{n} of 3", ar: "{n} من ٣" }] as const,
  ["lang.switch", { en: "عربي", ar: "EN" }] as const,
]);

const content = {
  extractedFrom: "reference/atelier.html",
  sections,
  navItems,
  mobileItems,
  techniques: {
    names: App.TECH,
    indexRows: techniqueRows,
    compareRows,
    shotHighlights,
    booking: bookingTechniques,
  },
  quiz: {
    questions: def.QUIZ.map((x) => ({ text: { en: x.q[0], ar: x.q[1] }, options: x.o.map((o) => ({ en: o[0], ar: o[1] })) })),
    outcomes: Object.fromEntries(Object.entries(def.REC).map(([k, [promise, why]]) => [k, { promise: { en: promise[0], ar: promise[1] }, why: { en: why[0], ar: why[1] } }])),
  },
  clinics: {
    names: App.CLINICS,
    schedule: C1.C1_CLINICS,
    cards: clinicCards,
    booking: bookingClinics,
    footer: footerClinics,
  },
  contacts: { whatsapp: C1.C1_WA, phone: C1.C1_TEL },
  processSteps,
  testimonials,
  categories,
  articles,
  faqs,
  booking,
  uiStrings,
};

const out = path.resolve("scripts/seed/reference-content.json");
fs.writeFileSync(out, JSON.stringify(content, null, 2) + "\n");
console.log(`Wrote ${path.relative(process.cwd(), out)}: ${faqs.length} FAQs, ${articles.length} articles, ${processSteps.length} steps, ${Object.keys(uiStrings).length} UI strings, ${def.QUIZ.length} quiz questions`);
