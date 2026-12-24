/**
 * New components for inner pages (Phase 3, decision 5). Each is assembled only from existing
 * design-system pieces: the same tokens, type scale, spacing rhythm, motion hooks and RTL rules
 * as the homepage. Listed in the Phase 3 report for review.
 */
import type { ReactNode } from "react";
import { flip, h2 as h2Style, wrap } from "@/components/c1/styles";
import { makeT, type Localized } from "@/components/c1/t";
import { Icon } from "@/components/c1/icons";
import type { Locale } from "@/lib/i18n/locales";

/**
 * NEW 1. PageIntro: top of an inner page. Eyebrow = .c1-eyebrow, title = .c1-h2 scale as h1,
 * lead = .c1-about__lead. Padding clears the fixed 76px nav plus the hero's text offset.
 */
export function PageIntro({ locale, eyebrow, title, lead, children }: { locale: Locale; eyebrow?: string; title: string; lead?: string | null; children?: ReactNode }) {
  const t = makeT(locale);
  const L = (s: string) => ({ ar: s, en: s });
  return (
    <section className="c1-intro pt-[calc(76px_+_clamp(60px,10vh,120px))] pb-[clamp(40px,6vh,72px)]">
      <div className={wrap}>
        {eyebrow && <span className="c1-eyebrow text-[13px] tracking-[.24em] uppercase mb-[28px] block text-teal">{t(L(eyebrow))}</span>}
        <h1 className={`${h2Style.replace("max-w-[20ch]", "max-w-[22ch]")}`}>{t(L(title))}</h1>
        {lead && <p className="c1-about__lead mt-[32px] text-[clamp(20px,1.7vw,24px)] leading-[1.55] font-[300] text-teal-ink max-w-[40ch]" data-fade>{t(L(lead))}</p>}
        {children}
      </div>
    </section>
  );
}

/** NEW 2. TechniqueLinks: the .c1-row__head look, as links to each technique page. */
export function TechniqueLinks({ locale, items }: { locale: Locale; items: { key: string; href: string; brandName: string; tag: string }[] }) {
  const t = makeT(locale);
  return (
    <div className="c1-index__list [border-top:1px_solid_var(--teal-15)]">
      {items.map((x) => (
        <div key={x.key} className="c1-row [border-bottom:1px_solid_var(--teal-15)]">
          <a href={x.href} className="c1-row__head group/head w-full grid grid-cols-[minmax(0,1fr)_auto_48px] gap-[24px] items-baseline py-[30px] px-0 text-start max-760:grid-cols-[1fr_40px]">
            <span className="c1-row__name text-[clamp(30px,4.4vw,68px)] font-[300] tracking-[-.03em] text-teal [transition:transform_.6s_var(--ease)] group-hover/head:[transform:translateX(14px)] rtl:group-hover/head:[transform:translateX(-14px)]">{x.brandName}</span>
            <span className="c1-row__tag text-[14px] opacity-[.7] max-760:hidden">{t({ ar: x.tag, en: x.tag })}</span>
            <Icon name="arrow-right" className={`c1-row__icon text-[26px] text-teal [transition:transform_.5s_var(--ease)] [justify-self:end] ${flip}`} />
          </a>
        </div>
      ))}
    </div>
  );
}

/** NEW 3. Pagination: the .c1-tabs look as real links (SEO-friendly numbered pages). */
export function Pagination({ locale, page, pages, href, labels }: { locale: Locale; page: number; pages: number; href: (n: number) => string; labels: { previous: string; next: string; label: string } }) {
  if (pages <= 1) return null;
  const t = makeT(locale);
  const L = (s: string) => ({ ar: s, en: s });
  const link = "inline-flex items-center h-[40px] px-[16px] text-[14px] [border:1px_solid_var(--teal-15)] [transition:background_.3s,color_.3s,border-color_.3s] hover:[border-color:var(--teal-50)] aria-[current=page]:bg-teal aria-[current=page]:text-sand aria-[current=page]:[border-color:var(--teal)]";
  const num = (n: number) => (locale === "ar" ? n.toLocaleString("ar-EG") : String(n));
  return (
    <nav className="c1-pagination mt-[56px] flex gap-[6px] flex-wrap" aria-label={labels.label}>
      {page > 1 && <a className={link} href={href(page - 1)} rel="prev">{t(L(labels.previous))}</a>}
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
        <a key={n} className={link} href={href(n)} aria-current={n === page ? "page" : undefined}>{num(n)}</a>
      ))}
      {page < pages && <a className={link} href={href(page + 1)} rel="next">{t(L(labels.next))}</a>}
    </nav>
  );
}

/** NEW 4. Prose: plain paragraphs, with "## " starting a heading, in the .c1-about__body p style (privacy, article body). */
export function Prose({ locale, paragraphs }: { locale: Locale; paragraphs: string[] }) {
  const t = makeT(locale);
  return (
    <section className="c1-prose pb-section">
      <div className={`${wrap} [&_p]:mt-[20px] [&_p]:text-[16px] [&_p]:leading-[1.85] [&_p]:max-w-[64ch] [&_p]:opacity-[.85] [&_h2]:mt-[44px] [&_h2]:text-[clamp(20px,1.8vw,26px)] [&_h2]:font-[400] [&_h2]:text-teal`}>
        {paragraphs.map((p, i) => (p.startsWith("## ") ? <h2 key={i}>{t({ ar: p.slice(3), en: p.slice(3) })}</h2> : <p key={i}>{t({ ar: p, en: p })}</p>))}
      </div>
    </section>
  );
}

/** NEW 5. CredsStrip: the .c1-creds markup, fed with any key/value items (technique attributes). */
export function CredsStrip({ locale, label, items }: { locale: Locale; label: string; items: { k: Localized; v: ReactNode }[] }) {
  const t = makeT(locale);
  return (
    <section className="c1-creds [border-block:1px_solid_var(--teal-15)]" aria-label={label}>
      <div className={wrap}>
        <ul className="grid grid-cols-[repeat(4,1fr)] [&_li]:py-[34px] [&_li]:pe-[28px] [&_li]:flex [&_li]:flex-col [&_li]:gap-[8px] [&_li+li]:ps-[28px] [&_li+li]:[border-inline-start:1px_solid_var(--teal-15)] [&_.k]:text-[13px] [&_.k]:opacity-[.6] [&_.v]:text-[18px] [&_.v]:leading-[1.45] [&_.v]:text-teal max-860:grid-cols-[1fr_1fr] max-860:[&_li:nth-child(3)]:ps-0 max-860:[&_li:nth-child(3)]:[border-inline-start:0] max-860:[&_li:nth-child(n+3)]:[border-top:1px_solid_var(--teal-15)] max-480:grid-cols-[1fr] max-480:[&_li+li]:ps-0 max-480:[&_li+li]:[border-inline-start:0] max-480:[&_li+li]:[border-top:1px_solid_var(--teal-15)]" data-stagger>
          {items.map((it, i) => <li key={i}><span className="k">{t(it.k)}</span><span className="v">{it.v}</span></li>)}
        </ul>
      </div>
    </section>
  );
}
