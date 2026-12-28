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

    /* ---------------- FAQ: animated open and close. Native <details> stays underneath, so it still
       works without this script; a click mid-animation reverses from the current height. */
    for (const d of $$<HTMLDetailsElement>("[data-faq]")) {
      const summary = d.querySelector("summary"), answer = d.querySelector("p");
      let running: Animation[] = [];
      if (!summary || !answer || RM) continue;
      on(summary, "click", (e) => {
        e.preventDefault();
        const from = d.offsetHeight, fade = d.open ? Number(getComputedStyle(answer).opacity) : 0;
        const opening = !d.open || d.hasAttribute("data-closing");
        running.forEach((a) => a.cancel());
        d.open = true;
        d.toggleAttribute("data-closing", !opening);
        const border = d.offsetHeight - d.clientHeight;
        const to = opening ? d.offsetHeight : summary.offsetHeight + border;
        const timing: KeyframeAnimationOptions = { duration: opening ? 450 : 350, easing: "cubic-bezier(.22,1,.36,1)" };
        d.style.overflow = "hidden";
        const size = d.animate({ height: [`${from}px`, `${to}px`] }, timing);
        const shown = Number(getComputedStyle(answer).opacity);
        running = [size, answer.animate({ opacity: [fade, opening ? shown : 0], transform: opening ? ["translateY(-8px)", "none"] : ["none", "translateY(-8px)"] }, timing)];
        size.onfinish = () => {
          if (!opening) d.open = false;
          d.removeAttribute("data-closing");
          d.style.overflow = "";
          running = [];
        };
      });
      off.push(() => { running.forEach((a) => a.cancel()); d.removeAttribute("data-closing"); d.style.overflow = ""; });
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
    for (const ba of $$("[data-ba]")) {
      const range = ba.querySelector("input");
      on(range, "input", () => ba.style.setProperty("--pos", `${range!.value}%`));
    }

    /* ---------------- results: move between patients, open one from its review, page the reviews */
    const gallery = $("[data-gallery]") as HTMLElement | null;
    const showReviews = (page: string) => {
      for (const r of $$("[data-review-page]")) r.hidden = r.dataset.reviewPage !== page;
      for (const b of $$("[data-review-go]")) b.setAttribute("aria-current", String(b.dataset.reviewGo === page));
    };
    const showResult = (id: string) => {
      for (const s of $$("[data-ba]")) s.hidden = s.dataset.result !== id;
      let name = "";
      for (const b of gallery?.querySelectorAll<HTMLElement>("[data-result-go]") ?? []) {
        const active = b.dataset.resultGo === id;
        b.setAttribute("aria-current", String(active));
        if (active) name = b.dataset.name ?? "";
      }
      for (const r of $$("[data-review]")) {
        r.classList.toggle("is-active", r.dataset.review === id);
        if (r.dataset.review === id && r.dataset.reviewPage) showReviews(r.dataset.reviewPage);
      }
      const label = $("[data-result-name]");
      if (label) label.textContent = name;
    };
    for (const b of $$("[data-review-go]")) on(b, "click", () => showReviews(b.dataset.reviewGo!));
    for (const b of $$("[data-result-go]")) {
      on(b, "click", () => {
        showResult(b.dataset.resultGo!);
        // On phones the photos sit above the reviews: bring them into view.
        const top = gallery?.getBoundingClientRect().top ?? 0;
        if (!gallery?.contains(b) && (top < 0 || top > window.innerHeight * 0.6)) {
          window.scrollTo({ top: window.scrollY + top - 100, behavior: RM ? "auto" : "smooth" });
        }
      });
    }
    for (const b of $$("[data-result-step]")) {
      on(b, "click", () => {
        const all = $$("[data-ba]");
        const next = (all.findIndex((s) => !s.hidden) + Number(b.dataset.resultStep) + all.length) % all.length;
        showResult(all[next]!.dataset.result!);
      });
    }

    /* ---------------- before / after images: arrows move the row, a click enlarges the image */
    const track = $("[data-shots-track]") as HTMLElement | null;
    const box = $("[data-shotbox]") as HTMLDialogElement | null;
    if (track && box) {
      const nav = $("[data-shots-nav]") as HTMLElement | null;
      const moves = $$("[data-shots-step]") as HTMLButtonElement[];
      // scrollLeft runs from 0 to negative in Arabic, so distances are compared without the sign.
      const sync = () => {
        const max = track.scrollWidth - track.clientWidth, at = Math.abs(track.scrollLeft);
        if (nav) nav.hidden = max < 4;
        for (const b of moves) b.disabled = b.dataset.shotsStep === "1" ? at > max - 4 : at < 4;
      };
      sync();
      on(track, "scroll", sync);
      const ro = new ResizeObserver(sync);
      ro.observe(track);
      off.push(() => ro.disconnect());
      for (const b of moves) {
        on(b, "click", () => {
          const step = (track.children[1] as HTMLElement).offsetLeft - (track.children[0] as HTMLElement).offsetLeft;
          // A full view at a time: three images on a computer, one on a phone.
          const view = Math.max(1, Math.round(track.clientWidth / Math.abs(step)));
          track.scrollBy({ left: Number(b.dataset.shotsStep) * step * view, behavior: RM ? "auto" : "smooth" });
        });
      }
      const full = $$("[data-shot-full]");
      let shown = 0;
      const show = (i: number) => { shown = (i + full.length) % full.length; full.forEach((el, k) => { el.hidden = k !== shown; }); };
      // The box eases in and out with its backdrop; moving to another image fades it in.
      const soft = "cubic-bezier(.16,1,.3,1)";
      let closing = false;
      const ease = (open: boolean) => {
        const hidden = { opacity: 0, transform: "translateY(24px) scale(.94)" }, seen = { opacity: 1, transform: "none" };
        const time = { duration: open ? 550 : 300, easing: open ? soft : "cubic-bezier(.4,0,.2,1)", fill: open ? "none" as const : "forwards" as const };
        const fade = open ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }];
        return [box.animate(open ? [hidden, seen] : [seen, hidden], time), box.animate(fade, { ...time, pseudoElement: "::backdrop" })];
      };
      const openBox = (i: number) => { show(i); box.showModal(); if (!RM) ease(true); };
      const closeBox = () => {
        if (closing || !box.open) return;
        if (RM) { box.close(); return; }
        closing = true;
        const running = ease(false);
        const done = () => { closing = false; box.close(); running.forEach((a) => a.cancel()); };
        running[0]!.finished.then(done, () => { closing = false; });
      };
      const step = (by: number) => {
        if (closing) return;
        show(shown + by);
        if (!RM) full[shown]!.animate([{ opacity: 0, transform: "scale(.985)" }, { opacity: 1, transform: "none" }], { duration: 400, easing: soft });
      };
      for (const b of $$("[data-shot]")) on(b, "click", () => openBox(Number(b.dataset.shot)));
      for (const b of $$("[data-shot-step]")) on(b, "click", () => step(Number(b.dataset.shotStep)));
      on($("[data-shot-close]"), "click", closeBox);
      on(box, "click", (e) => { if (e.target === box) closeBox(); });
      on(box, "cancel", (e) => { e.preventDefault(); closeBox(); });
      on(box, "keydown", (e) => {
        const key = (e as KeyboardEvent).key;
        if (full.length > 1 && (key === "ArrowLeft" || key === "ArrowRight")) step((key === "ArrowRight") !== rtl ? 1 : -1);
      });
    }

    /* ---------------- process steps: the step on the reading line is highlighted. Observed live, so
       it stays right when content above changes height (accordion, quiz, late images). */
    const steps = $$(".c1-pstep"), figs = $$(".c1-process__fig img");
    if (steps.length) {
      const setStep = (i: number) => { steps.forEach((s, k) => s.classList.toggle("is-on", k === i)); figs.forEach((f, k) => f.classList.toggle("is-on", k === i)); };
      setStep(0);
      const io = new IntersectionObserver((entries) => {
        for (const e of entries) if (e.isIntersecting) setStep(steps.indexOf(e.target as HTMLElement));
      }, { rootMargin: "-55% 0px -45% 0px" });
      steps.forEach((s) => io.observe(s));
      off.push(() => io.disconnect());
    }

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
        if (steps.length) {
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
        if (has(".c1-diff__grid")) {
          gsap.fromTo(".c1-diff__col--old .t", { "--strike": 0 }, { "--strike": 1, stagger: 0.15, duration: 0.8, ease: "power2.inOut", scrollTrigger: { trigger: ".c1-diff__grid", start: "top 70%" } });
          gsap.from(".c1-diff__col--new li", { opacity: 0, x: rtl ? -20 : 20, stagger: 0.12, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: ".c1-diff__grid", start: "top 65%" } });
        }
        if (has(".c1-journal__grid")) gsap.from(".c1-feature, .c1-post", { opacity: 0, y: 30, stagger: 0.08, duration: 1, ease: "expo.out", scrollTrigger: { trigger: ".c1-journal__grid", start: "top 80%" } });
        for (const el of $$("[data-fade]").filter((el) => !el.closest(".c1-hero"))) {
          gsap.from(el, { opacity: 0, y: 28, duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 86%" } });
        }
        if (has(".c1-compare tbody tr")) gsap.from(".c1-compare tbody tr", { opacity: 0, y: 16, stagger: 0.07, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: ".c1-compare table", start: "top 80%" } });
        if (has(".c1-gallery")) gsap.from(".c1-gallery", { opacity: 0, y: 30, duration: 1.2, ease: "power3.out", scrollTrigger: { trigger: ".c1-gallery", start: "top 82%" } });
        if (has(".c1-shots")) gsap.from(".c1-shots", { opacity: 0, y: 30, duration: 1.2, ease: "power3.out", scrollTrigger: { trigger: ".c1-shots", start: "top 82%" } });
        if (has(".c1-sig")) gsap.from(".c1-sig > *", { opacity: 0, y: 24, stagger: 0.12, duration: 1.2, ease: "power3.out", scrollTrigger: { trigger: ".c1-sig", start: "top 80%" } });
        for (const group of $$("[data-stagger]")) {
          gsap.from(group.children, { opacity: 0, y: 34, duration: 1, stagger: 0.1, ease: "expo.out", scrollTrigger: { trigger: group, start: "top 84%" } });
        }
        if (has(".c1-row")) gsap.from(".c1-row", { opacity: 0, y: 30, stagger: 0.08, duration: 1, ease: "expo.out", scrollTrigger: { trigger: ".c1-index__list", start: "top 80%" } });
      }, root);

      // One refresh once fonts and images are in (layout is stable: CLS 0). Each refresh measures
      // every trigger, a long task on slow phones, so it no longer also runs on the next frame.
      const refresh = () => { if (!cancelled) ScrollTrigger.refresh(); };
      // Later height changes (accordion, quiz, late images) would leave every trigger measured at the
      // old position, so measure again once the page height settles.
      let height = root.offsetHeight, timer = 0;
      const ro = new ResizeObserver(() => {
        if (root.offsetHeight === height) return;
        height = root.offsetHeight;
        window.clearTimeout(timer);
        timer = window.setTimeout(refresh, 250);
      });
      ro.observe(root);
      off.push(() => { ro.disconnect(); window.clearTimeout(timer); });
      const afterFonts = document.fonts?.ready ?? Promise.resolve();
      afterFonts.then(() => { if (document.readyState === "complete") refresh(); else on(window, "load", refresh); });
    });

    return () => { cancelled = true; off.forEach((f) => f()); ctx?.revert(); };
  }, [router, lead, brandColor, rtl, locale]);

  return null;
}
