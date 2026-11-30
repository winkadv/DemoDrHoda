/**
 * Shared class strings for the c1 design system (plan 6.3). Each constant is the exact Tailwind
 * translation of one reference rule; the leading word is the reference class kept as a hook.
 * Variants never carry two utilities for the same property (CSS order would decide), so every
 * button/link variant lists its full set.
 */

/** .c1 .wrap */
export const wrap = "wrap max-w-wrap mx-auto px-[var(--pad)]";

/** .c1 .btn core (size and colors come from the variants below) */
const btnCore =
  "btn group/btn inline-flex items-center gap-[12px] tracking-[.02em] [transition:background_.4s_var(--ease),transform_.2s] whitespace-nowrap active:[transform:translateY(1px)] [&_i]:text-[18px] [&_i]:[transition:transform_.4s_var(--ease)] [&:hover_i]:[transform:translateX(4px)] rtl:[&:hover_i]:[transform:translateX(-4px)]";

export const btn = {
  /** .c1 .btn */
  base: `${btnCore} h-[54px] px-[28px] text-[15px] bg-teal text-sand hover:bg-teal-ink`,
  /** .c1-nav .btn */
  nav: `${btnCore} h-[44px] px-[20px] text-[14px] bg-teal text-sand hover:bg-teal-ink`,
  /** .c1-mm .btn (the reference keeps .c1 .btn:hover, so hover turns teal-ink) */
  menu: `${btnCore} h-[54px] px-[28px] text-[15px] bg-sand text-teal-ink hover:bg-teal-ink mt-auto justify-center`,
  /** .c1-close .btn inside .c1-sig__cta (margin-top reset to 0) */
  closing: `${btnCore} h-[54px] px-[28px] text-[15px] bg-sand text-teal-ink hover:bg-sand-hover mt-0`,
  /** .c1-quiz .btn */
  quiz: `${btnCore} h-[54px] px-[28px] text-[15px] bg-sand text-teal-ink hover:bg-sand-hover`,
} as const;

/** .c1 .link (+ ::after underline) */
const linkCore =
  "link relative inline-flex items-center gap-[10px] py-[6px] after:content-[''] after:absolute after:inset-x-0 after:bottom-0 after:h-[1px] after:bg-current after:[transform-origin:var(--origin-left,left)] after:[transition:transform_.5s_var(--ease)] rtl:after:[transform-origin:right] hover:after:[transform:scaleX(.3)]";
export const link = {
  base: `${linkCore} text-[15px]`,
  /** .c1-hint .link */
  hint: `${linkCore} text-[14px] text-teal`,
} as const;

/** html[dir="rtl"] .c1 .flip */
export const flip = "flip rtl:[transform:scaleX(-1)]";

/** .c1-h2 */
export const h2 = "c1-h2 text-[clamp(34px,4vw,60px)] font-[300] tracking-[-.03em] leading-[1.1] text-teal max-w-[20ch] ar:leading-[1.5]";

/** .c1 .ln and .c1 .ln > span */
export const ln = "ln block overflow-hidden pb-[.06em] [&>span]:block [&>span]:whitespace-nowrap max-520:[&>span]:whitespace-normal";

/** .c1-sec */
export const sec = "c1-sec py-section";

/** The reference's .sr-only (base layer; Tailwind's own sr-only utility is blocked in site.css). */
export const srOnly = "sr-only";

/** .wa-ico */
export const waIco = "wa-ico w-[1.15em] h-[1.15em] fill-wa flex-none";

/** .c1-meta */
export const meta = "c1-meta block mt-[24px] text-[13px] opacity-[.65]";
