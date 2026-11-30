import { Fragment, type CSSProperties } from "react";
import { mediaImg } from "@/lib/media-url";
import type { ImageSlot } from "@/lib/image-sizes";
import { btn, flip, h2, link, ln, sec, wrap } from "@/components/c1/styles";
import { makeT, pick, type Localized } from "@/components/c1/t";
import { Icon } from "@/components/c1/icons";
import type { SiteData } from "@/server/content/site";

type Ctx = { site: SiteData };
const img = (site: SiteData, id: string | undefined, slot: ImageSlot) => mediaImg(id ? site.media[id] : undefined, slot);

/** Stagger index for the CSS hero entrance (site.css). Custom properties only: no visual style. */
const idx = (i: number) => ({ "--i": i }) as CSSProperties;

/**
 * Start times of the reference hero timeline (GSAP, kept as CSS keyframes): photo 0 to 1.6 s, lines
 * from 0.2 s with a 0.1 s stagger (1.1 s each), then eyebrow, sub and buttons at "-=.8" (1 s each,
 * 0.1 s stagger), then the watermark at "-=1.4". The timeline end depends on the number of lines.
 */
export function heroTimeline(lines: number): CSSProperties {
  const linesEnd = 0.2 + 0.1 * Math.max(lines - 1, 0) + 1.1;
  const afterLines = Math.max(1.6, linesEnd);
  const fadeAt = afterLines - 0.8;
  const end = Math.max(afterLines, fadeAt + 0.2 + 1);
  const s = (n: number) => `${Math.round(n * 1000) / 1000}s`;
  return { "--c1-fade-at": s(fadeAt), "--c1-mark-at": s(Math.max(end - 1.4, 0)) } as CSSProperties;
}

/** section.c1-hero */
export function Hero({ site }: Ctx) {
  const t = makeT(site.locale);
  const c = site.sections.hero as unknown as { eyebrow: Localized; lines: (Localized & { strong: boolean })[]; sub: Localized; book: Localized; discover: Localized; imageAlt: Localized; imageId: string; markImageId: string };
  return (
    <section style={heroTimeline(c.lines.length)} className="c1-hero min-h-[100dvh] grid grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] items-center relative overflow-hidden max-960:grid-cols-[1fr] max-960:[align-items:start]">
      <div className="c1-hero__text self-center pt-[76px] pe-[var(--pad)] pb-0 ps-[max(var(--pad),calc((100vw_-_1440px)/2_+_var(--pad)))] relative z-2 max-960:pt-[124px] max-960:pb-[24px] max-960:ps-[var(--pad)]">
        <span className="c1-eyebrow text-[13px] tracking-[.24em] uppercase mb-[28px] block text-teal">{t(c.eyebrow)}</span>
        <h1 className="font-[300] text-[clamp(40px,4.7vw,76px)] leading-[1.02] tracking-[-.035em] text-teal ar:leading-[1.3] ar:text-[clamp(42px,5.6vw,86px)] ar:font-[400] [&_strong]:font-[500]">
          {c.lines.map((line, i) => (
            <span key={i} className={ln}><span style={idx(i)}>{line.strong ? t(null, <strong>{line[site.locale]}</strong>) : t(line)}</span></span>
          ))}
        </h1>
        <p className="c1-hero__sub mt-[28px] max-w-[40ch] text-[17px] leading-[1.7] text-teal-ink opacity-[.82]" style={idx(1)} data-fade>{t(c.sub)}</p>
        {/* Phones keep both calls to action on one row: tighter gap and padding, no arrow icon. */}
        <div className="c1-hero__cta mt-[40px] flex flex-wrap gap-[28px] items-center max-560:flex-nowrap max-560:gap-[18px] max-480:gap-[12px]" style={idx(2)} data-fade>
          <button className={`${btn.base} max-560:shrink-0 max-560:px-[18px] max-560:text-[14px] max-480:px-[14px] max-480:text-[13.5px]`} data-book>{t(c.book)}<Icon name="arrow-right" className={`${flip} max-560:hidden`} /></button>
          <a className={`${link.base} max-560:shrink-0 max-560:text-[14px] max-480:text-[13.5px]`} href="#c1-shot">{t(c.discover)}</a>
        </div>
      </div>
      <div className="c1-hero__media relative h-full min-h-[560px] flex items-stretch self-stretch max-960:min-h-0">
        <img className="c1-hero__mark absolute w-[74%] top-[8%] end-[6%] opacity-[.07]" {...img(site, c.markImageId, "heroMark")} alt="" aria-hidden="true" />
        <figure className="c1-hero__photo relative w-full h-[100dvh] min-h-[560px] bg-sand overflow-hidden pt-[12px] flex justify-center items-end [container-type:size] max-960:h-[clamp(480px,70vh,620px)] max-960:min-h-0 max-960:pt-0 max-960:items-center">
          {/* Room light: a warm glow on the wall behind the chair and a darker floor plane below it. */}
          <span aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_42%_40%,rgba(255,248,238,.38),transparent_75%)] pointer-events-none" />
          <div className="relative shrink-0 w-[min(88cqh,100cqw)] aspect-square [transform:translateY(18px)] max-960:w-full max-960:h-full max-960:aspect-auto max-960:[transform:none]">
            <img className="absolute inset-0 w-full h-full object-contain [filter:sepia(.07)_saturate(.94)] max-960:object-cover max-960:[transform:scale(1.08)] max-960:origin-[50%_95%]" {...img(site, c.imageId, "heroPhoto")} alt={pick(c.imageAlt, site.locale)} fetchPriority="high" />
          </div>
        </figure>
      </div>
    </section>
  );
}

/** section.c1-creds */
export function Credentials({ site }: Ctx) {
  const t = makeT(site.locale);
  const c = site.sections.creds as unknown as { label: string; items: { k: Localized; v: Localized }[] };
  return (
    <section className="c1-creds [border-block:1px_solid_var(--teal-15)]" aria-label={c.label}>
      <div className={wrap}>
        <ul className="grid grid-cols-[repeat(4,1fr)] [&_li]:py-[34px] [&_li]:pe-[28px] [&_li]:flex [&_li]:flex-col [&_li]:gap-[8px] [&_li+li]:ps-[28px] [&_li+li]:[border-inline-start:1px_solid_var(--teal-15)] [&_.k]:text-[13px] [&_.k]:opacity-[.6] [&_.v]:text-[18px] [&_.v]:leading-[1.45] [&_.v]:text-teal max-860:grid-cols-[1fr_1fr] max-860:[&_li:nth-child(3)]:ps-0 max-860:[&_li:nth-child(3)]:[border-inline-start:0] max-860:[&_li:nth-child(n+3)]:[border-top:1px_solid_var(--teal-15)] max-480:grid-cols-[1fr] max-480:[&_li+li]:ps-0 max-480:[&_li+li]:[border-inline-start:0] max-480:[&_li+li]:[border-top:1px_solid_var(--teal-15)]" data-stagger>
          {c.items.map((it, i) => <li key={i}><span className="k">{t(it.k)}</span><span className="v">{t(it.v)}</span></li>)}
        </ul>
      </div>
    </section>
  );
}

/** section.c1-about */
export function About({ site }: Ctx) {
  const t = makeT(site.locale);
  const c = site.sections.about as unknown as { h2: Localized; lead: Localized; body: Localized; principles: { title: Localized; text: Localized }[]; signName: Localized; signTitle: Localized; portraitAlt: Localized; portraitId: string; signImageId: string };
  return (
    <section className={`c1-about ${sec} max-760:pt-[48px] max-760:pb-[64px]`} id="c1-about">
      <div className={`${wrap} grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-[clamp(40px,7vw,120px)] items-center max-860:grid-cols-[1fr]`}>
        <figure className="c1-about__portrait relative aspect-[4/5] overflow-hidden bg-sand">
          <img className="melt absolute top-[4%] left-[-30%] w-[160%] max-w-none h-auto" {...img(site, c.portraitId, "aboutPortrait")} alt={pick(c.portraitAlt, site.locale)} loading="lazy" />
        </figure>
        <div className="c1-about__body" data-fade>
          <h2 className={h2}>{t(c.h2)}</h2>
          <p className="c1-about__lead mt-[32px] text-[clamp(20px,1.7vw,24px)] leading-[1.55] font-[300] text-teal-ink max-w-[40ch]">{t(c.lead)}</p>
          <p className="mt-[20px] text-[16px] leading-[1.85] max-w-[52ch] opacity-[.85]">{t(c.body)}</p>
          <ol className="c1-principles mt-[44px] [border-top:1px_solid_var(--teal-15)] [&_li]:grid [&_li]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] [&_li]:gap-[24px] [&_li]:py-[20px] [&_li]:[border-bottom:1px_solid_var(--teal-15)] [&_b]:font-[400] [&_b]:text-[19px] [&_b]:text-teal [&_span]:text-[15px] [&_span]:leading-[1.6] [&_span]:opacity-[.8] max-860:[&_li]:grid-cols-[1fr] max-860:[&_li]:gap-[6px]">
            {c.principles.map((p, i) => <li key={i}><b>{t(p.title)}</b><span>{t(p.text)}</span></li>)}
          </ol>
          <div className="c1-about__sign mt-[40px] flex items-center gap-[16px] [&_img]:w-[44px] [&_img]:h-auto [&_b]:block [&_b]:font-[500] [&_b]:text-[16px] [&_small]:text-[13px] [&_small]:opacity-[.7]">
            <img {...img(site, c.signImageId, "aboutSign")} alt="" loading="lazy" />
            <div><b>{t(c.signName)}</b><small>{t(c.signTitle)}</small></div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Splits a quote into word spans server-side, as the reference's wordify() did in the browser. */
function words(text: string) {
  const ws = text.trim().split(/\s+/);
  return ws.map((w, i) => <Fragment key={i}><span className="w">{w}</span>{i < ws.length - 1 ? " " : null}</Fragment>);
}

/** section.c1-philo */
export function Philosophy({ site }: Ctx) {
  const t = makeT(site.locale);
  const c = site.sections.philosophy as unknown as { quote: Localized; cite: Localized };
  return (
    <section className="c1-philo py-section-philo text-center max-760:pt-[40px]">
      <div className={wrap}>
        <blockquote className="max-w-[1100px] mx-auto text-[clamp(28px,3.6vw,54px)] leading-[1.25] font-[300] tracking-[-.02em] ar:leading-[1.7] [&_.w]:text-teal-15 [&_.w]:[transition:none]" data-words>
          {t(null, words(c.quote[site.locale]))}
        </blockquote>
        <cite className="block mt-[44px] not-italic text-[15px] text-teal">{t(c.cite)}</cite>
      </div>
    </section>
  );
}

/** section.c1-diff */
export function Difference({ site }: Ctx) {
  const t = makeT(site.locale);
  const c = site.sections.difference as unknown as { h2: Localized; oldTitle: Localized; oldItems: Localized[]; newTitle: Localized; newItems: Localized[] };
  const col = "p-[clamp(28px,4vw,56px)] [&_h3]:text-[15px] [&_h3]:font-[400] [&_h3]:mb-[28px] [&_li]:flex [&_li]:items-center [&_li]:gap-[16px] [&_li]:py-[18px] [&_li]:px-0 [&_li]:text-[clamp(18px,1.6vw,22px)] [&_li]:font-[300] [&_li:last-child]:[border-bottom:0] [&_i]:text-[20px] [&_i]:flex-none";
  return (
    <section className={`c1-diff ${sec} bg-sand-soft`}>
      <div className={wrap}>
        <h2 className={h2} data-fade>{t(c.h2)}</h2>
        <div className="c1-diff__grid mt-[64px] grid grid-cols-[1fr_1fr] max-760:grid-cols-[1fr]">
          <div className={`c1-diff__col c1-diff__col--old ${col} [&_h3]:opacity-[.7] [&_li]:[border-bottom-width:1px] [&_li]:[border-bottom-style:solid] [&_li]:[border-bottom-color:var(--teal-15)] [border:1px_solid_var(--teal-15)] text-struck [&_.t]:relative [&_.t]:after:content-[''] [&_.t]:after:absolute [&_.t]:after:inset-x-0 [&_.t]:after:top-[55%] [&_.t]:after:h-[1px] [&_.t]:after:bg-current [&_.t]:after:[transform:scaleX(var(--strike,1))] [&_.t]:after:[transform-origin:var(--origin-left,left)] rtl:[&_.t]:after:[transform-origin:right]`}>
            <h3>{t(c.oldTitle)}</h3>
            <ul>{c.oldItems.map((x, i) => <li key={i}><Icon name="x" /><span className="t">{t(x)}</span></li>)}</ul>
          </div>
          <div className={`c1-diff__col c1-diff__col--new ${col} [&_h3]:opacity-[.8] [&_li]:[border-bottom-width:1px] [&_li]:[border-bottom-style:solid] [&_li]:[border-color:var(--sand-20)] bg-teal text-sand`}>
            <h3>{t(c.newTitle)}</h3>
            <ul>{c.newItems.map((x, i) => <li key={i}><Icon name="check" /><span>{t(x)}</span></li>)}</ul>
          </div>
        </div>
      </div>
    </section>
  );
}
