"use client";

/**
 * Client runtime for the c1 markup: a port of the reference's setup() and animate() (plan 6.2).
 * It attaches behavior to the server-rendered DOM, exactly like the reference did, so the HTML
 * stays identical. Every GSAP selector is guarded, so inner pages without a section stay quiet.
 */
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { loadMotion } from "@/components/features/motion";
import { LANG_COOKIE, type Locale } from "@/lib/i18n/locales";
import { submitPhoneLead } from "@/server/actions/leads";
import { parseEgyptPhone } from "@/lib/validation/phone";

export interface RuntimeProps { lead: { success: string; phoneShort: string; phoneLong: string; rateLimited: string; unavailable: string }; brandColor: string; rtl: boolean; locale: Locale }

export function C1Runtime({ lead, brandColor, rtl, locale }: RuntimeProps) {
  const router = useRouter();

  useEffect(() => {
    const root = document.getElementById("c1");
    if (!root) return;
    const RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const off: (() => void)[] = [];
    const on = <K extends keyof HTMLElementEventMap>(el: Element | Document | Window | null, ev: K | string, fn: (e: Event) => void) => {
      if (!el) return;
      el.addEventListener(ev, fn);
      off.push(() => el.removeEventListener(ev, fn));
    };
    const $ = (sel: string) => root.querySelector(sel);
    const $$ = <T extends Element = HTMLElement>(sel: string) => [...root.querySelectorAll<T>(sel)] as T[];

    /* ---------------- delegated booking (reference: root click on [data-book]) */
    on(root, "click", (e) => {
      const b = (e.target as Element).closest<HTMLElement>("[data-book]");
      // Requests started from the quiz result are recorded with source "quiz" (plan 7.3).
      if (b && root.contains(b)) window.dispatchEvent(new CustomEvent("c1:book", { detail: { clinic: b.dataset.clinic, tech: b.dataset.tech, source: b.closest(".c1-quiz") ? "quiz" : undefined } }));
    });

    /* ---------------- smooth in-page anchors */
    on(document, "click", (e) => {
      const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute("href")!.slice(1);
      if (id === "c1") { e.preventDefault(); window.scrollTo({ top: 0, behavior: RM ? "auto" : "smooth" }); return; }
      const target = id && document.getElementById(id);
      if (target) { e.preventDefault(); target.scrollIntoView({ behavior: RM ? "auto" : "smooth", block: "start" }); }
    });

    /* ---------------- language switch: remember the choice, keep the scroll position */
    for (const b of $$("[data-set-lang]")) {
      on(b, "click", () => {
        const lang = b.dataset.setLang!;
        if (b.getAttribute("aria-pressed") === "true") return;
        document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
        router.push(b.dataset.href!, { scroll: false });
      });
    }

    /* ---------------- mobile menu */
    const mm = $("[data-c1-mm]");
    const menuBtn = $("[data-c1-menu]");
    on(menuBtn, "click", () => { mm?.classList.add("is-open"); menuBtn?.setAttribute("aria-expanded", "true"); });
    for (const b of $$("[data-c1-menu-close]")) on(b, "click", () => { mm?.classList.remove("is-open"); menuBtn?.setAttribute("aria-expanded", "false"); });

    /* ---------------- technique index accordion */
    for (const row of $$(".c1-row")) {
      const head = row.querySelector<HTMLElement>(".c1-row__head"), body = row.querySelector<HTMLElement>(".c1-row__body");
      on(head, "click", () => {
        const open = !row.classList.contains("is-open");
        row.classList.toggle("is-open", open); head!.setAttribute("aria-expanded", String(open));
        loadMotion().then(({ gsap }) => gsap.to(body, { height: open ? "auto" : 0, duration: RM ? 0 : 0.7, ease: "expo.inOut" }));
      });
    }

    /* ---------------- journal filter (homepage list) */
    const grid = $(".c1-journal__grid");
    for (const b of $$("[data-filter]")) {
      on(b, "click", () => {
        const f = b.dataset.filter;
        for (const x of $$("[data-filter]")) x.setAttribute("aria-pressed", String(x === b));
        const items = $$(".c1-feature, .c1-post");
        items.forEach((el) => { el.hidden = !(f === "all" || el.dataset.cat === f); });
        const feature = $(".c1-feature") as HTMLElement | null;
        grid?.classList.toggle("no-feature", !!feature?.hidden);
        $("[data-journal-empty]")?.classList.toggle("show", !$(".c1-post:not([hidden])"));
        if (!RM) loadMotion().then(({ gsap }) => gsap.from(items.filter((el) => !el.hidden), { opacity: 0, y: 16, stagger: 0.06, duration: 0.6, ease: "power3.out" }));
      });
    }

    /* ---------------- before / after */
    const ba = $("[data-ba]") as HTMLElement | null;
    const range = ba?.querySelector("input");
    on(range ?? null, "input", () => ba!.style.setProperty("--pos", `${range!.value}%`));

    /* ---------------- "leave your number" (v0.6): the reference newsletter block, phone only */
    const news = $("[data-c1-news]") as HTMLFormElement | null;
    const shownAt = Date.now();
    on(news, "submit", async (e) => {
      e.preventDefault();
      const input = news!.elements.namedItem("phone") as HTMLInputElement, msg = news!.querySelector(".c1-news__msg")!, btn = news!.querySelector("button")!;
      const honeypot = news!.elements.namedItem("website") as HTMLInputElement | null;
      const fail = (text: string) => { msg.className = msg.className.replace(/\berr\b/g, "").trim() + " err"; msg.textContent = text; };
      // Same rule as the server: only numbers that are clearly too short or too long are refused.
      const check = parseEgyptPhone(input.value);
      if (!check.ok) return fail(check.reason === "too_short" ? lead.phoneShort : lead.phoneLong);
      if (btn.classList.contains("is-loading")) return;
      btn.classList.add("is-loading");
      const res = await submitPhoneLead({ phone: input.value, locale, pagePath: location.pathname, website: honeypot?.value ?? "" }, Date.now() - shownAt)
        .catch(() => ({ ok: false as const, error: "unavailable" as const }));
      btn.classList.remove("is-loading");
      if (res.ok) { input.value = ""; msg.classList.remove("err"); msg.textContent = lead.success; return; }
      const byError: Record<string, string> = { phoneShort: lead.phoneShort, phoneLong: lead.phoneLong, rate_limited: lead.rateLimited };
      fail(byError[res.error] ?? lead.unavailable);
    });

    /* ---------------- motion: the reference's animate(), guarded per selector. GSAP arrives as its
       own chunk after hydration (Phase 8); everything above works without it. */
    let cancelled = false;
    let ctx: { revert: () => void } | undefined;
    loadMotion().then(({ gsap, ScrollTrigger }) => {
      if (cancelled) return;
      ctx = gsap.context(() => {
        const has = (sel: string) => !!root.querySelector(sel);
        const nav = $(".c1-nav");
        const steps = $$(".c1-pstep"), figs = $$(".c1-process__fig img");
        const setStep = (i: number) => { steps.forEach((s, k) => s.classList.toggle("is-on", k === i)); figs.forEach((f, k) => f.classList.toggle("is-on", k === i)); };
        if (steps.length) {
          setStep(0);
          steps.forEach((s, i) => ScrollTrigger.create({ trigger: s, start: "top 55%", end: "bottom 55%", onToggle: (self) => { if (self.isActive) setStep(i); } }));
          gsap.to(".c1-process__bar span", { scaleX: 1, ease: "none", scrollTrigger: { trigger: ".c1-process__steps", start: "top 55%", end: "bottom 55%", scrub: true } });
        }
        if (nav) {
          ScrollTrigger.create({ start: 80, end: "max", onEnter: () => nav.classList.add("is-solid"), onLeaveBack: () => nav.classList.remove("is-solid") });
          nav.classList.toggle("is-solid", window.scrollY > 80);
        }
        const wa = $("[data-c1-wa]");
        if (wa) {
          ScrollTrigger.create({ start: () => window.innerHeight * 0.8, end: "max", onEnter: () => wa.classList.add("is-on"), onLeaveBack: () => wa.classList.remove("is-on") });
          wa.classList.toggle("is-on", window.scrollY > window.innerHeight * 0.8);
        }
        if (RM) return;

        // The hero entrance timeline runs as CSS keyframes from first paint (site.css, Phase 8); only
        // the scroll-linked watermark drift stays here.
        if (has(".c1-hero")) gsap.to(".c1-hero__mark", { yPercent: -18, ease: "none", scrollTrigger: { trigger: ".c1-hero", start: "top top", end: "bottom top", scrub: true } });
        if (has(".c1-philo .w")) gsap.to(".c1-philo .w", { color: brandColor, stagger: 0.05, ease: "none", scrollTrigger: { trigger: ".c1-philo blockquote", start: "top 75%", end: "bottom 45%", scrub: true } });
        if (has(".c1-shot")) {
          gsap.from(".c1-shot .ln > span", { yPercent: 110, duration: 1.3, stagger: 0.15, ease: "expo.out", scrollTrigger: { trigger: ".c1-shot", start: "top 70%" } });
          if (has(".c1-shot__figure img")) gsap.to(".c1-shot__figure img", { yPercent: -6, ease: "none", scrollTrigger: { trigger: ".c1-shot__figure", start: "top bottom", end: "bottom top", scrub: true } });
        }
        if (has(".c1-about__portrait img")) gsap.from(".c1-about__portrait img", { opacity: 0, y: 30, scale: 1.04, duration: 1.6, ease: "power3.out", scrollTrigger: { trigger: ".c1-about__portrait", start: "top 80%" } });
        if (has(".c1-principles li")) gsap.from(".c1-principles li", { opacity: 0, y: 20, stagger: 0.1, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: ".c1-principles", start: "top 85%" } });
        if (has(".c1-diff__grid")) {
          gsap.fromTo(".c1-diff__col--old .t", { "--strike": 0 }, { "--strike": 1, stagger: 0.15, duration: 0.8, ease: "power2.inOut", scrollTrigger: { trigger: ".c1-diff__grid", start: "top 70%" } });
          gsap.from(".c1-diff__col--new li", { opacity: 0, x: rtl ? -20 : 20, stagger: 0.12, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: ".c1-diff__grid", start: "top 65%" } });
        }
        if (has(".c1-journal__grid")) gsap.from(".c1-feature, .c1-post", { opacity: 0, y: 30, stagger: 0.08, duration: 1, ease: "expo.out", scrollTrigger: { trigger: ".c1-journal__grid", start: "top 80%" } });
        for (const el of $$("[data-fade]").filter((el) => !el.closest(".c1-hero"))) {
          gsap.from(el, { opacity: 0, y: 28, duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 86%" } });
        }
        if (has(".c1-compare tbody tr")) gsap.from(".c1-compare tbody tr", { opacity: 0, y: 16, stagger: 0.07, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: ".c1-compare table", start: "top 80%" } });
        if (has(".c1-ba")) gsap.from(".c1-ba", { opacity: 0, y: 30, duration: 1.2, ease: "power3.out", scrollTrigger: { trigger: ".c1-ba", start: "top 82%" } });
        if (has(".c1-sig")) gsap.from(".c1-sig > *", { opacity: 0, y: 24, stagger: 0.12, duration: 1.2, ease: "power3.out", scrollTrigger: { trigger: ".c1-sig", start: "top 80%" } });
        for (const group of $$("[data-stagger]")) {
          gsap.from(group.children, { opacity: 0, y: 34, duration: 1, stagger: 0.1, ease: "expo.out", scrollTrigger: { trigger: group, start: "top 84%" } });
        }
        if (has(".c1-row")) gsap.from(".c1-row", { opacity: 0, y: 30, stagger: 0.08, duration: 1, ease: "expo.out", scrollTrigger: { trigger: ".c1-index__list", start: "top 80%" } });
      }, root);

      // One refresh once fonts and images are in (layout is stable: CLS 0). Each refresh measures
      // every trigger, a long task on slow phones, so it no longer also runs on the next frame.
      const refresh = () => { if (!cancelled) ScrollTrigger.refresh(); };
      const afterFonts = document.fonts?.ready ?? Promise.resolve();
      afterFonts.then(() => { if (document.readyState === "complete") refresh(); else on(window, "load", refresh); });
    });

    return () => { cancelled = true; off.forEach((f) => f()); ctx?.revert(); };
  }, [router, lead, brandColor, rtl, locale]);

  return null;
}
