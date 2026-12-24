"use client";

/**
 * .c1-cc concierge booking overlay: React port of the reference's booking engine (App.booking +
 * the c1 setup), with the approved deviations: date only (no time grid), the v0.4 phone rule, and
 * an all-day tentative calendar entry. Markup, classes and data attributes follow the reference so
 * the shared CSS states ([data-step].is-current, .is-done ...) apply unchanged.
 *
 * Submitting calls the createBookingRequest server action (Phase 4). `inline` renders the same
 * steps inside the /book page instead of the full-screen overlay.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadMotion } from "@/components/features/motion";
import { availableDays, interpolate, makeIcs, todayIn } from "@/lib/booking-engine";
import { waLink } from "@/lib/content/links";
import { submitBookingRequest } from "@/server/actions/booking";
import { parseEgyptPhone } from "@/lib/validation/phone";
import { normalizeDigits } from "@/lib/format/digits";
import { btn, flip, link } from "@/components/c1/styles";
import { Icon, WaIcon } from "@/components/c1/icons";
import type { Locale } from "@/lib/i18n/locales";
import type { ImgProps } from "@/lib/media-url";

type L = { en: string; ar: string };
export interface BookingProps {
  locale: Locale;
  asideImage: ImgProps;
  copy: {
    asideCaption: L; dialogLabel: string; closeLabel: string;
    steps: { clinic: L; technique: L; date: L; dateNote: L; health: L; contact: L };
    techniques: { value: string; subtitle: L | null; label: L | null }[];
    health: { ageLabel: L; conditionsPrompt: L; pregnancyHint: L; consent: L };
    contact: { nameLabel: L; phoneLabel: L; phonePlaceholder: string; confirm: L };
    success: { title: L; text: L; refLabel: L; addToCalendar: L; confirmWhatsapp: L; directions: L };
    back: L; next: L;
  };
  clinics: { key: string; name: string; shortName: string; subLabel: string | null; mapQuery: string; mapUrl: string | null; weekdays: number[]; closures: string[]; phoneE164: string | null; whatsappE164: string | null }[];
  techniques: { key: string; brandName: string; name: string; bookingSubtitle: string }[];
  conditions: { key: string; label: L; isChronic: boolean; isPregnancy: boolean; isExclusive: boolean }[];
  rules: { horizonDays?: number; maxDays?: number; minAge?: number; maxAge?: number };
  ui: Record<string, string>;
  /** Global numbers from settings; a clinic's own number wins (plan v0.5, decision 3). */
  contacts: { phoneE164: string | null; whatsappE164: string | null };
  /** Rendered inside the /book page instead of as the full-screen overlay. */
  inline?: boolean;
}

type State = { clinic?: string; technique?: string; date?: string; age?: number; conds?: string[]; consent?: boolean };
type Source = "overlay" | "book_page" | "quiz";
type StepKey = "clinic" | "technique" | "date" | "age" | "conds" | "consent";
const REQUIRE: Record<number, StepKey[]> = { 1: ["clinic"], 2: ["technique"], 3: ["date"], 4: ["age", "conds", "consent"], 5: [] };
const STEPS = 5;
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function BookingOverlay(props: BookingProps) {
  const { locale, copy, ui, inline = false } = props;
  const idp = inline ? "bk" : "c1";
  const T = (x: L | null | undefined) => <span className={locale}>{x?.[locale] ?? ""}</span>;
  const rootRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const errRef = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(inline);
  // The aside photo is fetched only once a visitor shows booking intent (Phase 8): the closed
  // overlay is visibility:hidden, which browsers still download images for.
  const [asideWanted, setAsideWanted] = useState(false);
  const [source, setSource] = useState<Source>(inline ? "book_page" : "overlay");
  const startedAt = useRef(0);
  const honeypot = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState(1);
  const [dir, setDir] = useState(1);
  const [state, setState] = useState<State>({});
  const [stepError, setStepError] = useState("");
  const [ageText, setAgeText] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [fieldErr, setFieldErr] = useState<{ name?: string; phone?: string }>({});
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<null | { ref: string; ics: string; wa: string; map: string }>(null);

  const fmt = useCallback((iso: string, o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { ...o, timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)), [locale]);

  const clinic = props.clinics.find((c) => c.key === state.clinic);
  const days = useMemo(() => clinic ? availableDays(todayIn("Africa/Cairo"), { weekdays: clinic.weekdays, closures: clinic.closures, horizonDays: props.rules.horizonDays, maxDays: props.rules.maxDays }) : [], [clinic, props.rules]);
  const techniqueName = (key?: string) => key === "advise" ? ui["booking.adviseName"] : props.techniques.find((t) => t.key === key)?.name;

  const reset = useCallback(() => {
    setState({}); setStepError(""); setAgeText(""); setName(""); setPhone(""); setFieldErr({}); setDone(null); setLoading(false);
  }, []);

  const go = useCallback((n: number, d = 1) => { setStep(Math.max(1, Math.min(STEPS, n))); setDir(d); setStepError(""); }, []);

  const doOpen = useCallback((clinicKey?: string, tech?: string, from?: Source) => {
    setAsideWanted(true);
    reset();
    const next: State = {};
    if (clinicKey && props.clinics.some((c) => c.key === clinicKey)) next.clinic = clinicKey;
    if (tech && (tech === "advise" || props.techniques.some((t) => t.key === tech))) next.technique = tech;
    setState(next);
    go(next.clinic ? (next.technique ? 3 : 2) : 1);
    setSource(from ?? (inline ? "book_page" : "overlay"));
    startedAt.current = Date.now();
    setOpen(true);
    if (inline) { rootRef.current?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" }); return; }
    document.body.style.overflow = "hidden";
    const el = rootRef.current;
    if (el && !reducedMotion()) {
      loadMotion().then(({ gsap }) => {
        gsap.fromTo(el, { clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0% 0 0 0)", duration: 0.9, ease: "expo.inOut" });
        gsap.fromTo(el.querySelector(".c1-cc__aside img"), { scale: 1.15 }, { scale: 1, duration: 1.6, ease: "expo.out" });
      });
    }
  }, [go, reset, inline, props.clinics, props.techniques]);

  const doClose = useCallback(() => {
    const finish = () => { setOpen(false); document.body.style.overflow = ""; };
    const el = rootRef.current;
    if (!el || reducedMotion()) finish();
    else loadMotion().then(({ gsap }) => gsap.to(el, { clipPath: "inset(0 0 100% 0)", duration: 0.7, ease: "expo.inOut", onComplete: finish }));
  }, []);

  // Booking intent (pointer over or focus on any booking button) starts the aside photo download.
  useEffect(() => {
    if (inline || asideWanted) return;
    const intent = (e: Event) => { if ((e.target as Element | null)?.closest?.("[data-book]")) setAsideWanted(true); };
    document.addEventListener("pointerover", intent, { passive: true });
    document.addEventListener("focusin", intent);
    return () => { document.removeEventListener("pointerover", intent); document.removeEventListener("focusin", intent); };
  }, [inline, asideWanted]);

  // Delegated [data-book] clicks (dispatched by C1Runtime) and Escape, as in the reference.
  useEffect(() => {
    const onBook = (e: Event) => { const d = (e as CustomEvent<{ clinic?: string; tech?: string; source?: Source }>).detail; doOpen(d.clinic, d.tech, d.source); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && open && !inline) doClose(); };
    window.addEventListener("c1:book", onBook);
    document.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("c1:book", onBook); document.removeEventListener("keydown", onKey); };
  }, [doOpen, doClose, open, inline]);

  // /book deep links: ?clinic=tanta&technique=plus preselects both and opens on the day step.
  useEffect(() => {
    if (!inline) return;
    startedAt.current = Date.now();
    const q = new URLSearchParams(window.location.search);
    const c = q.get("clinic") ?? undefined, tq = q.get("technique") ?? undefined;
    if (!c && !tq) return;
    const id = window.setTimeout(() => doOpen(c, tq, "book_page"), 0);
    return () => window.clearTimeout(id);
  }, [inline, doOpen]);

  // Step entrance (reference onStep).
  useEffect(() => {
    if (!open || reducedMotion()) return;
    const cur = mainRef.current?.querySelector<HTMLElement>(`[data-step="${step}"]`);
    if (cur) loadMotion().then(({ gsap }) => gsap.fromTo(cur, { opacity: 0, y: 24 * dir }, { opacity: 1, y: 0, duration: 0.7, ease: "expo.out" }));
  }, [step, dir, open]);

  const errorFor = (k: StepKey) => ({
    clinic: ui["booking.error.clinic"], technique: ui["booking.error.technique"], date: ui["booking.error.date"],
    age: ui["booking.error.age"], conds: ui["booking.error.conds"], consent: ui["booking.error.consent"],
  })[k] ?? "";

  const showStepError = (msg: string) => {
    setStepError(msg);
    const err = errRef.current;
    if (err && !reducedMotion()) loadMotion().then(({ gsap }) => gsap.fromTo(err, { x: -6 }, { x: 0, duration: 0.5, ease: "elastic.out(1, .3)" }));
  };

  const next = () => {
    const missing = REQUIRE[step]!.find((k) => k === "conds" ? !state.conds?.length : !state[k]);
    if (missing) return showStepError(errorFor(missing));
    go(step + 1, 1);
  };

  const set = (patch: State) => { setState((s) => ({ ...s, ...patch })); setStepError(""); };
  const pickClinic = (key: string) => set({ clinic: key, date: undefined });

  const conds = state.conds ?? [];
  const toggleCond = (key: string) => {
    const on = conds.includes(key);
    const exclusive = props.conditions.find((c) => c.key === key)?.isExclusive;
    const exclusiveKeys = props.conditions.filter((c) => c.isExclusive).map((c) => c.key);
    const nextConds = exclusive ? (on ? [] : [key]) : on ? conds.filter((c) => c !== key) : [...conds.filter((c) => !exclusiveKeys.includes(c)), key];
    set({ conds: nextConds.length ? nextConds : undefined });
  };
  const chronic = props.conditions.some((c) => c.isChronic && conds.includes(c.key));
  const pregnancy = props.conditions.some((c) => c.isPregnancy && conds.includes(c.key));

  const onAge = (v: string) => {
    const clean = normalizeDigits(v).replace(/\D/g, "").slice(0, 2);
    setAgeText(clean);
    const n = Number(clean);
    set({ age: n >= (props.rules.minAge ?? 16) && n <= (props.rules.maxAge ?? 90) ? n : undefined });
  };

  const whenLong = state.date ? fmt(state.date, { weekday: "long", day: "numeric", month: "long" }) : "";

  // The clinic's own numbers win over the global ones; with neither, the link is not rendered.
  const waNumber = clinic?.whatsappE164 ?? props.contacts.whatsappE164;
  const phoneNumber = clinic?.phoneE164 ?? props.contacts.phoneE164;

  const showDone = (ref: string) => {
    const c = clinic!;
    const description = [`${copy.success.refLabel[locale]} ${ref}`, phoneNumber ?? ""].filter(Boolean).join("\n");
    const ics = makeIcs({ ref, date: state.date!, summary: interpolate(ui["booking.calendarTitle"] ?? "", { clinic: c.name }), location: c.mapQuery, description, stamp: new Date() });
    const msg = interpolate(ui["booking.whatsappMessage"] ?? "", { clinic: c.name, when: whenLong, ref });
    setDone({
      ref,
      ics: `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`,
      wa: waLink(waNumber, msg) ?? "",
      map: c.mapUrl ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.mapQuery)}`,
    });
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: { name?: string; phone?: string } = {};
    if (name.trim().length < 3) errs.name = ui["booking.error.name"];
    const p = parseEgyptPhone(phone);
    if (!p.ok) errs.phone = ui[p.reason === "too_short" ? "booking.error.phoneShort" : "booking.error.phoneLong"];
    setFieldErr(errs);
    if (errs.name || errs.phone) return;
    if (loading) return;
    setLoading(true);
    const input = {
      clinic: state.clinic, technique: state.technique, date: state.date, age: String(state.age ?? ""), conditions: state.conds ?? [],
      consent: state.consent === true, name, phone, locale, source, website: honeypot.current?.value ?? "",
    };
    const res = await submitBookingRequest(input, Date.now() - startedAt.current).catch(() => ({ ok: false as const, error: "unavailable" as const }));
    setLoading(false);
    if (res.ok) return showDone(res.ref);
    if ("errors" in res) {
      const { name: nameErr, phone: phoneErr, ...rest } = res.errors;
      setFieldErr({ name: nameErr ? ui[nameErr] : undefined, phone: phoneErr ? ui[phoneErr] : undefined });
      const other = Object.values(rest)[0];
      if (other) showStepError(ui[other] ?? "");
      return;
    }
    showStepError(ui[res.error === "rate_limited" ? "booking.error.rateLimited" : "booking.error.unavailable"] ?? "");
  };

  const opt = "c1-opt w-full flex justify-between items-center gap-[16px] py-[22px] px-0 [border-bottom:1px_solid_var(--teal-15)] text-start text-[clamp(20px,2vw,28px)] font-[300] [transition:padding_.5s_var(--ease),color_.3s] [&_small]:text-[14px] [&_small]:opacity-[.65] [&_small]:block [&_small]:mt-[4px] [&_i]:opacity-0 [&_i]:[transition:opacity_.3s] [&_i]:text-teal hover:ps-[14px] hover:text-teal aria-pressed:text-teal aria-pressed:ps-[14px] aria-pressed:[&_i]:opacity-100";
  const field = "c1-field flex flex-col gap-[8px] mb-[24px] max-w-[520px] [&_label]:text-[14px] [&_input]:h-[54px] [&_input]:[border-style:none_none_solid_none] [&_input]:[border-width:0_0_1px_0] [&_input]:[border-color:currentColor_currentColor_var(--teal-50)_currentColor] [&_input]:bg-transparent [&_input]:text-[20px] [&_input]:p-0 [&_input]:[outline:none] [&_input:focus]:[border-color:var(--teal)] [&_input:focus]:[box-shadow:var(--shadow-field-focus)] [&_input::placeholder]:text-teal-50";
  const pressed = (v: boolean) => (v ? "true" : "false");

  // Grid tracks follow the document direction. Keep the wider form on the physical left.
  const columns = locale === "ar"
    ? "grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
    : "grid-cols-[minmax(0,7fr)_minmax(0,5fr)]";

  return (
    <div
      ref={rootRef}
      className={`${inline ? "c1-cc c1-cc--inline relative bg-sand" : `c1-cc fixed inset-0 z-overlay grid ${columns} bg-sand invisible [&.is-open]:visible max-860:grid-cols-[1fr]`} [&_h3]:text-[clamp(30px,3.4vw,50px)] [&_h3]:font-[300] [&_h3]:tracking-[-.03em] [&_h3]:text-teal [&_h3]:leading-[1.15] [&_h3]:mb-[40px] ar:[&_h3]:leading-[1.5]${open ? " is-open" : ""}`}
      {...(inline ? { id: "book", "data-c1-book-inline": "" } : { "data-c1-cc": "", role: "dialog", "aria-modal": true, "aria-label": copy.dialogLabel, inert: !open })}
    >
      {!inline && <div className="c1-cc__aside duo ltr:[order:1] relative bg-sand overflow-hidden max-860:hidden [&_img]:absolute [&_img]:inset-0 [&_img]:w-full [&_img]:h-full [&_img]:object-cover [&_img]:object-[50%_20%] [&_p]:z-1 [&_p]:absolute [&_p]:[inset:auto_40px_40px] [&_p]:text-teal-ink [&_p]:py-[18px] [&_p]:px-[22px] [&_p]:bg-caption-veil [&_p]:text-[22px] [&_p]:leading-[1.5] [&_p]:font-[300] [&_p]:max-w-[22ch]">
        <img {...(asideWanted ? props.asideImage : {})} alt="" aria-hidden="true" loading="lazy" />
        <p>{T(copy.asideCaption)}</p>
      </div>}
      <div ref={mainRef} className={`c1-cc__main relative ${inline ? "pt-[32px] px-0 pb-[40px]" : "overflow-y-auto pt-[32px] px-[clamp(24px,6vw,96px)] pb-[120px]"} flex flex-col${done ? " is-done" : ""}`} data-booking="c1">
        <div className="c1-cc__top flex justify-between items-center mb-[clamp(32px,8vh,80px)]">
          <div className="c1-cc__progress flex-1 h-[1px] bg-teal-15 me-[32px] relative"><span className="absolute inset-0 bg-teal [transform-origin:var(--origin-left,left)] [transition:transform_.8s_var(--ease)] rtl:[transform-origin:right]" data-progress style={{ transform: `scaleX(${step / STEPS})` }} /></div>
          {!inline && <button className="c1-cc__close text-[28px] text-teal" data-c1-close aria-label={copy.closeLabel} onClick={doClose}><Icon name="x" /></button>}
        </div>

        <div data-step="1" data-require="clinic" className={step === 1 ? "is-current" : ""}>
          <h3>{T(copy.steps.clinic)}</h3>
          <div data-group="clinic">
            {props.clinics.map((c) => (
              <button key={c.key} className={opt} data-pick="clinic" data-value={c.key} aria-pressed={pressed(state.clinic === c.key)} onClick={() => pickClinic(c.key)}>
                <span><span className={locale}>{c.shortName}</span>{c.subLabel && <small><span className={locale}>{c.subLabel}</span></small>}</span><Icon name="check" />
              </button>
            ))}
          </div>
        </div>

        <div data-step="2" data-require="technique" className={step === 2 ? "is-current" : ""}>
          <h3>{T(copy.steps.technique)}</h3>
          <div data-group="technique">
            {props.techniques.map((tq) => (
              <button key={tq.key} className={opt} data-pick="technique" data-value={tq.key} aria-pressed={pressed(state.technique === tq.key)} onClick={() => set({ technique: tq.key })}>
                <span>{tq.brandName}<small>{T({ en: tq.bookingSubtitle, ar: tq.bookingSubtitle })}</small></span><Icon name="check" />
              </button>
            ))}
            {copy.techniques.filter((x) => x.value === "advise").map((x) => (
              <button key="advise" className={opt} data-pick="technique" data-value="advise" aria-pressed={pressed(state.technique === "advise")} onClick={() => set({ technique: "advise" })}>
                <span>{T(x.label)}</span><Icon name="check" />
              </button>
            ))}
          </div>
        </div>

        <div data-step="3" data-require="date" className={step === 3 ? "is-current" : ""}>
          <h3>{T(copy.steps.date)}</h3>
          <div className="c1-days flex gap-[8px] overflow-x-auto pb-[8px] [scrollbar-width:thin]" data-days data-day-class="c1-day">
            {!days.length ? <p style={{ opacity: 0.6, fontSize: 14 }}>{ui["booking.daysEmpty"]}</p> : days.map((d) => (
              <button key={d} type="button" className="c1-day flex-[0_0_auto] w-[76px] py-[14px] px-0 text-center [border:1px_solid_var(--teal-15)] leading-[1.3] [transition:background_.3s,color_.3s] [&_b]:block [&_b]:text-[24px] [&_b]:font-[400] [&_small]:text-[12px] [&_small]:opacity-[.7] aria-pressed:bg-teal aria-pressed:text-sand aria-pressed:[border-color:var(--teal)]" data-date={d} aria-pressed={pressed(state.date === d)} onClick={() => set({ date: d })}>
                <small>{fmt(d, { weekday: "short" })}</small><b>{fmt(d, { day: "numeric" })}</b><small>{fmt(d, { month: "short" })}</small>
              </button>
            ))}
          </div>
          <p className="c1-cc__note mt-[16px] text-[13px] opacity-[.6]">{T(copy.steps.dateNote)}</p>
        </div>

        <div data-step="4" data-require="age,conds,consent" className={step === 4 ? "is-current" : ""}>
          <h3>{T(copy.steps.health)}</h3>
          <div className={field}><label htmlFor={`${idp}-age`}>{T(copy.health.ageLabel)}</label><input id={`${idp}-age`} inputMode="numeric" maxLength={2} data-c1-age dir="ltr" value={ageText} onChange={(e) => onAge(e.target.value)} /></div>
          <p className="c1-sub text-[14px] mt-[36px] mx-0 mb-[12px] opacity-[.7]">{T(copy.health.conditionsPrompt)}</p>
          <div className="c1-chips flex flex-wrap gap-[8px]" data-c1-conds>
            {props.conditions.map((c) => (
              <button key={c.key} type="button" className="c1-chip h-[44px] px-[16px] [border:1px_solid_var(--teal-15)] text-[15px] [transition:background_.3s,color_.3s,border-color_.3s] [&:not([aria-pressed=true]):hover]:[border-color:var(--teal-50)] aria-pressed:bg-teal aria-pressed:text-sand aria-pressed:[border-color:var(--teal)]" data-cond={c.key} aria-pressed={pressed(conds.includes(c.key))} onClick={() => toggleCond(c.key)}>{T(c.label)}</button>
            ))}
          </div>
          <div className="c1-hint mt-[18px] py-[14px] px-[16px] bg-sand-soft text-[14px] leading-[1.6] flex flex-wrap gap-[6px_14px] items-center" hidden={!(chronic && state.technique !== "advise")}>
            <span>{ui["compare.chronic.after_assessment"]}</span>
            <button type="button" className={link.hint} onClick={() => set({ technique: "advise" })}>{ui["booking.adviseName"]}</button>
          </div>
          <div className="c1-hint mt-[18px] py-[14px] px-[16px] bg-sand-soft text-[14px] leading-[1.6] flex flex-wrap gap-[6px_14px] items-center" data-c1-preg hidden={!pregnancy}><span>{T(copy.health.pregnancyHint)}</span></div>
          <label className="c1-check mt-[26px] flex gap-[12px] items-start text-[14px] leading-[1.6] max-w-[56ch] cursor-pointer [&_input]:w-[20px] [&_input]:h-[20px] [&_input]:mt-[2px] [&_input]:mb-0 [&_input]:mx-0 [&_input]:[accent-color:var(--teal)] [&_input]:flex-none">
            <input type="checkbox" data-c1-consent checked={!!state.consent} onChange={(e) => set({ consent: e.target.checked || undefined })} /><span>{T(copy.health.consent)}</span>
          </label>
        </div>

        <form data-step="5" data-final noValidate className={step === 5 ? "is-current" : ""} onSubmit={onSubmit}>
          <h3 data-hide-on-done>{T(copy.steps.contact)}</h3>
          <div data-hide-on-done>
            <div className="c1-summary text-[16px] leading-[2] mb-[32px] py-[20px] px-0 [border-block:1px_solid_var(--teal-15)] [&_b]:font-[500] [&_b]:text-teal" data-summary hidden={!state.clinic && !state.technique && !state.date}>
              {clinic && <div><span>{ui["booking.summary.clinic"]}</span> <b>{clinic.name}</b></div>}
              {state.technique && <div><span>{ui["booking.summary.technique"]}</span> <b>{techniqueName(state.technique)}</b></div>}
              {state.date && <div><span>{ui["booking.summary.when"]}</span> <b>{whenLong}</b></div>}
            </div>
            <div className={field}><label htmlFor={`${idp}-name`}>{T(copy.contact.nameLabel)}</label><input id={`${idp}-name`} name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /><span className="field-error" data-err="name">{fieldErr.name ?? ""}</span></div>
            <div className={field}><label htmlFor={`${idp}-phone`}>{T(copy.contact.phoneLabel)}</label><input id={`${idp}-phone`} name="phone" inputMode="tel" autoComplete="tel" placeholder={copy.contact.phonePlaceholder} dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} /><span className="field-error" data-err="phone">{fieldErr.phone ?? ""}</span></div>
            {/* Honeypot (plan 10.2): invisible to people, filled by bots; a filled value stores nothing. */}
            <label className="sr-only" aria-hidden="true"><input ref={honeypot} name="website" tabIndex={-1} autoComplete="off" defaultValue="" /></label>
            <button className={`${btn.base}${loading ? " is-loading" : ""}`} type="submit" data-submit aria-busy={loading || undefined}>{T(copy.contact.confirm)}</button>
          </div>
          <div className="c1-success [&&_h3]:mb-[20px] [&_p]:text-[17px] [&_p]:leading-[1.8] [&_p]:max-w-[46ch]" data-success>
            <h3>{T(copy.success.title)}</h3>
            <p>{T(copy.success.text)}</p>
            <p className="c1-ref mt-[28px] text-[14px] [&_b]:text-[26px] [&_b]:font-[400] [&_b]:text-teal [&_b]:block [&_b]:tracking-[.08em]">{T(copy.success.refLabel)}<b data-ref>{done?.ref ?? ""}</b></p>
            <div className="c1-done__actions mt-[28px] flex flex-wrap gap-[10px_26px]">
              <a className={link.base} data-c1-ics download="dr-hoda-appointment.ics" href={done?.ics} style={{ cursor: "pointer" }}><Icon name="calendar-plus" />{T(copy.success.addToCalendar)}</a>
              {waNumber && <a className={link.base} data-c1-wa-confirm href={done?.wa || undefined} style={{ cursor: "pointer" }} target="_blank" rel="noopener"><WaIcon />{T(copy.success.confirmWhatsapp)}</a>}
              <a className={link.base} data-c1-map href={done?.map} style={{ cursor: "pointer" }} target="_blank" rel="noopener"><Icon name="map-pin" />{T(copy.success.directions)}</a>
            </div>
          </div>
        </form>

        <p ref={errRef} className="c1-cc__err text-[14px] text-error min-h-[1.4em] mt-[16px]" data-step-error aria-live="polite">{stepError}</p>
        <div className="c1-cc__nav mt-[48px] flex gap-[28px] items-center" data-hide-on-done>
          <button className={link.base} data-back hidden={step === 1} onClick={() => go(step - 1, -1)}><Icon name="arrow-left" className={flip} />{T(copy.back)}</button>
          <button className={btn.base} data-next style={{ display: step === STEPS ? "none" : "" }} onClick={next}>{T(copy.next)}<Icon name="arrow-right" className={flip} /></button>
        </div>
      </div>
    </div>
  );
}
