import type { ReactNode } from "react";
import { mediaImg } from "@/lib/media-url";
import { routes } from "@/lib/routes";
import { btn, flip, h2, link, meta, sec, wrap } from "@/components/c1/styles";
import { fill, makeT, type Localized } from "@/components/c1/t";
import { Icon } from "@/components/c1/icons";
import type { SiteData } from "@/server/content/site";

type Step = { id: string; numberLabel: Localized; title: Localized; body: Localized; bullets: Localized[]; mediaId: string | null; objectPosition: string | null };

/** section.c1-process */
export function Process({ site, steps }: { site: SiteData; steps: Step[] }) {
  const t = makeT(site.locale);
  const c = site.sections.process as unknown as { h2: Localized; intro: Localized; book: Localized };
  return (
    <section className={`c1-process ${sec}`} id="c1-process">
      <div className={`${wrap} c1-process__grid grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-[clamp(40px,7vw,120px)] [align-items:start] max-860:grid-cols-[1fr]`}>
        <div className="c1-process__aside sticky top-[110px] max-860:static [&>p]:mt-[20px] [&>p]:text-[17px] [&>p]:leading-[1.7] [&>p]:opacity-[.8] [&>p]:max-w-[36ch]">
          <h2 className={h2}>{t(c.h2)}</h2>
          <p>{t(c.intro)}</p>
          <figure className="c1-process__fig relative mt-[40px] aspect-[4/3.4] overflow-hidden bg-sand max-860:hidden [&_img]:absolute [&_img]:inset-0 [&_img]:w-full [&_img]:h-full [&_img]:object-cover [&_img]:opacity-0 [&_img]:[transition:opacity_.9s_var(--ease)] [&_img.is-on]:opacity-100" aria-hidden="true">
            {steps.map((s, i) => (
              <img key={s.id} className={i === 0 ? "is-on" : undefined} {...mediaImg(s.mediaId ? site.media[s.mediaId] : undefined, "processFigure")} alt="" style={s.objectPosition ? { objectPosition: s.objectPosition } : undefined} loading="lazy" />
            ))}
          </figure>
          <div className="c1-process__bar mt-[24px] h-[1px] bg-teal-15 relative max-860:hidden"><span className="absolute inset-0 bg-teal [transform-origin:var(--origin-left,left)] [transform:scaleX(0)] rtl:[transform-origin:right]" /></div>
        </div>
        <div>
          <ol className="c1-process__steps">
            {steps.map((s, i) => (
              <li key={s.id} className="c1-pstep min-h-[62vh] flex flex-col justify-center py-[48px] px-0 [border-top:1px_solid_var(--teal-15)] opacity-[.6] [transition:opacity_.6s_var(--ease)] [&.is-on]:opacity-100 max-860:min-h-0 max-860:opacity-100 [&_h3]:mt-[14px] [&_h3]:text-[clamp(32px,3.4vw,52px)] [&_h3]:font-[300] [&_h3]:tracking-[-.03em] [&_h3]:text-teal [&_h3]:leading-[1.1] ar:[&_h3]:leading-[1.5] [&_p]:mt-[18px] [&_p]:text-[17px] [&_p]:leading-[1.75] [&_p]:max-w-[46ch] [&_ul]:mt-[22px] [&_ul]:grid [&_ul]:gap-[8px] [&_ul]:text-[14px] [&_ul]:opacity-[.8] [&_ul_li]:flex [&_ul_li]:gap-[10px] [&_ul_li]:items-center [&_ul_i]:text-teal" data-step-i={i}>
                <span className="c1-pstep__n text-[14px] text-teal">{t(s.numberLabel)}</span>
                <h3>{t(s.title)}</h3>
                <p>{t(s.body)}</p>
                <ul>{s.bullets.map((b, k) => <li key={k}><Icon name="check" /><span>{t(b)}</span></li>)}</ul>
              </li>
            ))}
          </ol>
          <div className="c1-process__cta pt-[40px] [border-top:1px_solid_var(--teal-15)]"><button className={btn.base} data-book>{t(c.book)}<Icon name="arrow-right" className={flip} /></button></div>
        </div>
      </div>
    </section>
  );
}

type Testimonial = { id: string; quote: Localized; displayName: Localized; brandName: string | null; beforeMediaId?: string | null; afterMediaId?: string | null };

/** Reviews per page inside the section; "/results" has its own numbered pages. */
const REVIEWS_PER_VIEW = 3;
const pageBtn = "min-w-[40px] h-[40px] px-[12px] inline-grid place-items-center text-[14px] [border:1px_solid_var(--teal-15)] [transition:background_.3s,color_.3s,border-color_.3s] hover:[border-color:var(--teal-50)] aria-[current=true]:bg-teal aria-[current=true]:text-sand aria-[current=true]:[border-color:var(--teal)]";

type ResultImage = { id: string; key: string; width: number; height: number };

/**
 * Before/after images: each is one finished picture holding both photos, shown whole and with no
 * patient details. A swipeable row on the homepage, a grid on /results; a click enlarges it.
 */
function ResultImages({ site, images, grid }: { site: SiteData; images: ResultImage[]; grid: boolean }) {
  const L = (ar: string, en: string) => (site.locale === "ar" ? ar : en);
  const num = (n: number) => (site.locale === "ar" ? n.toLocaleString("ar-EG") : String(n));
  const alt = (i: number) => L(`نتيجة ${num(i + 1)}: صورة قبل وبعد`, `Result ${num(i + 1)}: before and after`);
  const caption = (site.sections.results as unknown as { caption: Localized }).caption;
  const round = "w-[48px] h-[48px] grid place-items-center text-[18px] text-teal [border:1px_solid_var(--teal-15)] [transition:background_.3s,color_.3s,opacity_.3s] hover:bg-teal hover:text-sand disabled:opacity-[.3] disabled:pointer-events-none";
  const layout = grid
    ? "grid grid-cols-3 gap-[clamp(14px,2vw,28px)] max-960:grid-cols-2 max-520:grid-cols-[1fr]"
    : "flex gap-[clamp(14px,2vw,28px)] overflow-x-auto [scroll-snap-type:x_mandatory] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>li]:shrink-0 [&>li]:[scroll-snap-align:start] [&>li]:w-[calc((100%-2*clamp(14px,2vw,28px))/3)] max-960:[&>li]:w-[calc((100%-clamp(14px,2vw,28px))/2)] max-520:[&>li]:w-[84%]";
  return (
    <div className="c1-shots mt-[56px]" data-shots>
      <ul className={`list-none m-0 p-0 ${layout}`} data-shots-track>
        {images.map((m, i) => (
          <li key={m.id}>
            <button type="button" className="group/shot relative block w-full overflow-hidden aspect-[4/5] bg-sand-soft [border:1px_solid_var(--teal-15)] cursor-zoom-in focus-visible:[outline:2px_solid_var(--teal)] focus-visible:[outline-offset:-4px]" data-shot={i} aria-haspopup="dialog" aria-label={`${L("تكبير", "Enlarge")} ${alt(i)}`}>
              <img className="w-full h-full object-contain [transition:transform_.8s_var(--ease)] group-hover/shot:[transform:scale(1.025)]" {...mediaImg(m, "resultCard")} width={m.width} height={m.height} alt={alt(i)} loading="lazy" draggable={false} />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-[20px] flex items-center justify-between gap-[20px]">
        <p className="text-[13px] opacity-[.65]">{caption[site.locale]}</p>
        {!grid && images.length > 1 && (
          <div className="flex gap-[8px] shrink-0" data-shots-nav>
            <button type="button" className={round} data-shots-step="-1" aria-label={L("النتائج السابقة", "Previous results")}><Icon name="arrow-left" className={flip} /></button>
            <button type="button" className={round} data-shots-step="1" aria-label={L("النتائج التالية", "Next results")}><Icon name="arrow-right" className={flip} /></button>
          </div>
        )}
      </div>
      <dialog className="c1-shotbox m-auto p-0 border-0 bg-transparent max-w-none max-h-none w-fit h-fit backdrop:bg-[rgb(10_40_38/.82)]" data-shotbox aria-label={L("صورة قبل وبعد", "Before and after image")}>
        <div className="flex flex-col bg-sand">
          {images.map((m, i) => <img key={m.id} className="block object-contain w-[min(94vw,720px,calc((100dvh-110px)*.8))] aspect-[4/5]" {...mediaImg(m, "resultFull")} alt={alt(i)} loading="lazy" data-shot-full={i} hidden />)}
          <div className="flex items-center justify-between p-[8px] [border-top:1px_solid_var(--teal-15)]">
            <div className="flex gap-[8px]">{images.length > 1 && <>
              <button type="button" className={round} data-shot-step="-1" aria-label={L("النتيجة السابقة", "Previous result")}><Icon name="arrow-left" className={flip} /></button>
              <button type="button" className={round} data-shot-step="1" aria-label={L("النتيجة التالية", "Next result")}><Icon name="arrow-right" className={flip} /></button>
            </>}</div>
            <button type="button" className={round} data-shot-close aria-label={L("إغلاق", "Close")}><Icon name="x" /></button>
          </div>
        </div>
      </dialog>
    </div>
  );
}

/** section.c1-results */
/** `allHref` null hides "See all results" (on the results page itself). */
export function Results({ site, testimonials, images = [], allHref, as: Heading = "h2", children }: { site: SiteData; testimonials: Testimonial[]; images?: ResultImage[]; allHref: string | null; as?: "h1" | "h2"; children?: ReactNode }) {
  const t = makeT(site.locale);
  const c = site.sections.results as unknown as { h2: Localized; before: { label: Localized; note: Localized }; after: { label: Localized; note: Localized }; sliderLabel: string; caption: Localized; allLink: Localized };
  const tag = site.techniques.find((x) => x.isCore)?.brandName ?? "";
  const L = (ar: string, en: string) => (site.locale === "ar" ? ar : en);
  const num = (n: number) => (site.locale === "ar" ? n.toLocaleString("ar-EG") : String(n));
  const photo = (id: string | null | undefined) => (id ? site.media[id] : undefined);
  // One before/after pair per patient. Until a real pair exists, every review shows the placeholder.
  const real = testimonials.filter((r) => photo(r.beforeMediaId) && photo(r.afterMediaId));
  const slides: (Testimonial | null)[] = real.length ? real : testimonials.length ? testimonials : [null];
  // The images carry the section; the slider joins them only for reviews that have their own photos.
  const slider = !images.length || real.length > 0;
  const allLink = allHref && <a className={link.base} href={allHref}>{t(c.allLink)}<Icon name="arrow-right" className={flip} /></a>;
  const pages = allHref ? Math.ceil(testimonials.length / REVIEWS_PER_VIEW) : 1;
  return (
    <section className={`c1-results ${sec} ${Heading === "h1" ? "pt-[clamp(130px,14vw,190px)]" : "[border-top:1px_solid_var(--teal-15)]"}`} id="c1-results">
      <div className={wrap}>
        <Heading className={h2} data-fade>{t(c.h2)}</Heading>
        {images.length > 0 && <ResultImages site={site} images={images} grid={!allHref} />}
        {images.length > 0 && !testimonials.length && <div className="mt-[28px]">{allLink}{children}</div>}
        {(testimonials.length > 0 || !images.length) && <div className={`c1-results__grid mt-[56px] grid ${slider ? "grid-cols-[minmax(0,5fr)_minmax(0,6fr)]" : "grid-cols-[1fr]"} gap-[clamp(40px,6vw,100px)] [align-items:start] max-860:grid-cols-[1fr] [&_figcaption]:mt-[14px] [&_figcaption]:text-[13px] [&_figcaption]:opacity-[.65]`}>
          {slider && <figure className="c1-gallery" data-gallery>
            {slides.map((r, i) => (
              <div key={r?.id ?? "placeholder"} className="c1-ba relative aspect-[4/5] overflow-hidden [--pos:50%] select-none" data-ba hidden={i > 0} data-result={r?.id ?? ""}>
                <div className="c1-ba__img c1-ba__before absolute inset-0 flex flex-col justify-end rtl:items-end rtl:text-end gap-[4px] p-[22px] text-[13px] text-teal-ink [background:repeating-linear-gradient(135deg,transparent_0_14px,var(--teal-08)_14px_15px),var(--sand-soft)] [&_i]:text-[28px] [&_i]:text-teal [&_i]:mb-[6px] [&_small]:opacity-[.6] [&_b]:max-w-[44%] [&_small]:max-w-[44%]">{photo(r?.beforeMediaId)
                  ? <><img className="absolute inset-0 w-full h-full object-cover" {...mediaImg(photo(r?.beforeMediaId), "beforeAfter")} alt={`${c.before.label[site.locale]}: ${r!.displayName[site.locale]}`} loading="lazy" draggable={false} /><b className="absolute bottom-[18px] left-0 mx-[18px] w-fit py-[4px] px-[10px] bg-sand text-teal [font-weight:400]">{t(c.before.label)}</b></>
                  : <><Icon name="image" /><b>{t(c.before.label)}</b><small>{t(c.before.note)}</small></>}</div>
                <div className="c1-ba__img c1-ba__after absolute inset-0 flex flex-col justify-end gap-[4px] p-[22px] text-[13px] text-teal-ink items-end text-end rtl:items-start rtl:text-start [background:repeating-linear-gradient(135deg,transparent_0_14px,var(--teal-15)_14px_15px),var(--sand-deep)] [clip-path:inset(0_0_0_var(--pos))] [&_i]:text-[28px] [&_i]:text-teal [&_i]:mb-[6px] [&_small]:opacity-[.6] [&_b]:max-w-[44%] [&_small]:max-w-[44%]">{photo(r?.afterMediaId)
                  ? <><img className="absolute inset-0 w-full h-full object-cover" {...mediaImg(photo(r?.afterMediaId), "beforeAfter")} alt={`${c.after.label[site.locale]}: ${r!.displayName[site.locale]}`} loading="lazy" draggable={false} /><b className="absolute bottom-[18px] right-0 mx-[18px] w-fit py-[4px] px-[10px] bg-sand text-teal [font-weight:400]">{t(c.after.label)}</b></>
                  : <><Icon name="image" /><b>{t(c.after.label)}</b><small>{t(c.after.note)}</small></>}</div>
                {(r ? r.brandName : tag) && <span className="c1-ba__tag absolute top-[18px] start-[18px] py-[6px] px-[12px] text-[12px] bg-teal text-sand pointer-events-none">{r ? r.brandName : tag}</span>}
                <input className="peer absolute inset-0 w-full h-full m-0 opacity-0 cursor-ew-resize" type="range" min="5" max="95" defaultValue="50" dir="ltr" aria-label={c.sliderLabel} />
                <span className="c1-ba__line absolute top-0 bottom-0 left-[var(--pos)] w-[1px] bg-teal pointer-events-none" />
                <span className="c1-ba__handle absolute top-[50%] left-[var(--pos)] w-[44px] h-[44px] [transform:translate(-50%,-50%)] grid place-items-center bg-teal text-sand text-[18px] pointer-events-none peer-focus-visible:[outline:2px_solid_var(--teal-ink)] peer-focus-visible:[outline-offset:3px]"><Icon name="arrows-left-right" /></span>
              </div>
            ))}
            {slides.length > 1 && (
              <div className="mt-[16px] flex items-center justify-between gap-[16px] flex-wrap">
                <span className="text-[15px] text-teal" aria-live="polite" data-result-name>{t(slides[0]!.displayName)}</span>
                <nav className="flex gap-[6px] flex-wrap" aria-label={L("التنقل بين النتائج", "Browse results")}>
                  <button type="button" className={pageBtn} data-result-step="-1" aria-label={L("النتيجة السابقة", "Previous result")}><Icon name="arrow-left" className={flip} /></button>
                  {slides.map((r, i) => <button key={r!.id} type="button" className={pageBtn} data-result-go={r!.id} data-name={r!.displayName[site.locale]} aria-current={i === 0} aria-label={`${L("نتيجة", "Result")} ${num(i + 1)}: ${r!.displayName[site.locale]}`}>{num(i + 1)}</button>)}
                  <button type="button" className={pageBtn} data-result-step="1" aria-label={L("النتيجة التالية", "Next result")}><Icon name="arrow-right" className={flip} /></button>
                </nav>
              </div>
            )}
            <figcaption>{t(c.caption)}</figcaption>
          </figure>}
          <div className="c1-reviews [&_blockquote]:py-[30px] [&_blockquote]:px-0 [&_blockquote]:[border-bottom:1px_solid_var(--teal-15)] [&_blockquote:first-child]:pt-0 [&_blockquote_p]:text-[clamp(20px,1.8vw,26px)] [&_blockquote_p]:font-[300] [&_blockquote_p]:leading-[1.5] [&_blockquote_p]:tracking-[-.01em] [&_blockquote_p]:text-teal ar:[&_blockquote_p]:leading-[1.8] [&_footer]:mt-[16px] [&_footer]:flex [&_footer]:justify-between [&_footer]:items-center [&_footer]:gap-[12px] [&_footer]:flex-wrap [&_footer]:text-[14px] [&_footer_b]:font-[500] [&_footer>span]:py-[4px] [&_footer>span]:px-[10px] [&_footer>span]:[border:1px_solid_var(--teal-15)] [&_footer>span]:text-[12px] [&_footer>span]:text-teal [&_.link]:mt-[28px]" data-stagger>
            {testimonials.map((r, i) => {
              const linked = slider && slides.length > 1 && slides.includes(r);
              return (
                <blockquote key={r.id} className="relative [&.is-active_p]:[text-decoration:underline] [&.is-active_p]:[text-decoration-thickness:1px] [&.is-active_p]:[text-underline-offset:6px] [&:has(button):hover_p]:text-teal-ink" data-review={r.id} data-review-page={pages > 1 ? Math.floor(i / REVIEWS_PER_VIEW) : undefined} hidden={pages > 1 && i >= REVIEWS_PER_VIEW}>
                  <p>{t(r.quote)}</p>
                  <footer>
                    <b>{t(r.displayName)}</b>
                    {r.brandName && <span>{r.brandName}</span>}
                    {/* The button covers the whole review, so a click anywhere on it shows this patient's result. */}
                    {linked && <button type="button" className="ms-auto text-teal text-[14px] underline [text-underline-offset:4px] after:absolute after:inset-0 after:content-['']" data-result-go={r.id} data-name={r.displayName[site.locale]} aria-label={`${L("شاهد نتيجة", "See the result of")} ${r.displayName[site.locale]}`}>{L("شاهد النتيجة", "See result")}</button>}
                  </footer>
                </blockquote>
              );
            })}
            {pages > 1 && (
              <nav className="mt-[24px] flex gap-[6px] flex-wrap" aria-label={L("صفحات الآراء", "Review pages")}>
                {Array.from({ length: pages }, (_, i) => <button key={i} type="button" className={pageBtn} data-review-go={i} aria-current={i === 0} aria-label={`${L("صفحة", "Page")} ${num(i + 1)}`}>{num(i + 1)}</button>)}
              </nav>
            )}
            {allLink}
            {children}
          </div>
        </div>}
      </div>
    </section>
  );
}

type Clinic = SiteData["clinics"][number];

/** One clinic card (.c1-clinic). Reused on the clinics page, where `href` links the name to the clinic page. */
export function ClinicCard({ site, clinic: cl, href }: { site: SiteData; clinic: Clinic; href?: string }) {
  const t = makeT(site.locale);
  const ui = site.ui;
  const L = (s: string | null | undefined) => ({ ar: s ?? "", en: s ?? "" });
  return (
    <article className="c1-clinic py-[40px] pe-[40px] ps-0 [border-top:1px_solid_var(--teal)] flex flex-col gap-[16px] [&_h3]:text-[clamp(34px,3.6vw,54px)] [&_h3]:font-[300] [&_h3]:tracking-[-.03em] [&_h3]:text-teal [&>p]:text-[15px] [&>p]:leading-[1.7] [&>p]:opacity-[.8] [&>p]:flex-1">
      <h3>{href ? <a href={href}>{t(L(cl.shortName))}</a> : t(L(cl.shortName))}</h3>
      <p>{t(L(cl.description))}</p>
      <dl className="c1-clinic__meta grid gap-[10px] py-[18px] px-0 [border-block:1px_solid_var(--teal-15)] text-[14px] [&_div]:flex [&_div]:justify-between [&_div]:gap-[16px] [&_dt]:opacity-[.6] [&_dd]:m-0 [&_dd]:text-teal [&_dd]:text-end">
        <div><dt>{t(L(ui["clinic.days"]))}</dt><dd>{t(L(cl.daysLabel))}</dd></div>
        <div><dt>{t(L(ui["clinic.appointments"]))}</dt><dd>{t(L(cl.hoursLabel))}</dd></div>
        {cl.address && <div><dt>{t(L(ui["clinic.address"]))}</dt><dd className="max-w-[26ch] leading-[1.6]">{t(L(cl.address))}</dd></div>}
      </dl>
      <div className="c1-clinic__actions flex flex-wrap gap-[8px_24px]">
        <button className={link.base} data-book data-clinic={cl.key}>{t(L(ui["clinic.choose"]))}<Icon name="arrow-right" className={flip} /></button>
      </div>
    </article>
  );
}

/** section.c1-clinics */
export function Clinics({ site, as = "h2", id = "c1-clinics", linkPages = false }: { site: SiteData; as?: "h1" | "h2"; id?: string; linkPages?: boolean }) {
  const t = makeT(site.locale);
  const c = site.sections.clinics as unknown as { h2: Localized };
  const H = as;
  return (
    <section className="c1-clinics bg-sand-soft py-section" id={id}>
      <div className={wrap}>
        <H className="text-[clamp(34px,4vw,60px)] font-[300] tracking-[-.03em] text-teal leading-[1.1] ar:leading-[1.5]" data-fade>{t(c.h2)}</H>
        <div className="c1-clinics__grid grid grid-cols-[repeat(3,1fr)] mt-[72px] max-860:grid-cols-[1fr] [&_.c1-clinic+.c1-clinic]:ps-[40px] [&_.c1-clinic+.c1-clinic]:[border-inline-start:1px_solid_var(--teal-15)] max-860:[&_.c1-clinic+.c1-clinic]:ps-0 max-860:[&_.c1-clinic+.c1-clinic]:[border-inline-start:0]" data-stagger>
          {site.clinics.map((cl) => <ClinicCard key={cl.id} site={site} clinic={cl} href={linkPages ? routes.clinic(site.locale, cl.slug) : undefined} />)}
        </div>
      </div>
    </section>
  );
}

export type JournalItem = { id: string; slug: string; title: string; excerpt: string | null; readingMinutes: number; featured: boolean; categoryKey: string; coverMediaId: string | null };
type Category = { key: string; slug: string; name: string };

export function articleMeta(site: SiteData, a: JournalItem, categories: Category[]) {
  const cat = categories.find((c) => c.key === a.categoryKey);
  return fill(site.ui["journal.meta"] ?? "{category} · {minutes}", { category: cat?.name ?? "", minutes: a.readingMinutes }, site.locale);
}

/** section.c1-journal (homepage): one feature + list, with the client-side filter. */
export function Journal({ site, articles, categories }: { site: SiteData; articles: JournalItem[]; categories: Category[] }) {
  const t = makeT(site.locale);
  const c = site.sections.journal as unknown as { h2: Localized; filterLabel: string; allTab: Localized; empty: Localized; allLink: Localized; readArticle: Localized };
  const L = (s: string) => ({ ar: s, en: s });
  const feature = articles.find((a) => a.featured) ?? articles[0];
  const posts = articles.filter((a) => a !== feature);
  const cover = feature?.coverMediaId ? site.media[feature.coverMediaId] : undefined;
  const portraitCover = feature?.coverMediaId && [
    site.sections.hero?.imageId, site.sections.about?.portraitId, site.sections.shot?.imageId,
  ].includes(feature.coverMediaId);
  return (
    <section className={`c1-journal ${sec}`} id="c1-journal">
      <div className={wrap}>
        <div className="c1-journal__head flex justify-between items-end gap-[32px] flex-wrap">
          <h2 className={h2} data-fade>{t(c.h2)}</h2>
          <div className={tabs} role="group" aria-label={c.filterLabel}>
            <button data-filter="all" aria-pressed="true">{t(c.allTab)}</button>
            {categories.map((cat) => <button key={cat.key} data-filter={cat.key} aria-pressed="false">{t(L(cat.name))}</button>)}
          </div>
        </div>
        <div className="c1-journal__grid mt-[56px] grid grid-cols-[minmax(0,6fr)_minmax(0,5fr)] gap-[clamp(32px,5vw,80px)] [align-items:start] [&.no-feature]:grid-cols-[1fr] max-860:grid-cols-[1fr]">
          {feature && (
            <article className="c1-feature group/feature [&_h3]:mt-[10px] [&_h3]:text-[clamp(26px,2.6vw,38px)] [&_h3]:font-[300] [&_h3]:tracking-[-.02em] [&_h3]:leading-[1.2] [&_h3]:text-teal ar:[&_h3]:leading-[1.6] [&_p]:mt-[14px] [&_p]:text-[16px] [&_p]:leading-[1.75] [&_p]:opacity-[.8] [&_p]:max-w-[52ch] [&_.link]:mt-[20px]" data-cat={feature.categoryKey}>
              <a href={routes.article(site.locale, feature.slug)}>
                <figure className="c1-feature__img aspect-[16/11] overflow-hidden relative bg-sand"><img data-portrait={portraitCover || undefined} className="w-full h-full object-cover object-[50%_15%] [transition:transform_1.2s_var(--ease)] group-hover/feature:[transform:scale(1.04)]" {...mediaImg(cover, "journalFeature")} alt="" loading="lazy" /></figure>
                <span className={meta}>{t(L(articleMeta(site, feature, categories)))}</span>
                <h3>{t(L(feature.title))}</h3>
                {feature.excerpt && <p>{t(L(feature.excerpt))}</p>}
                <span className={link.base}>{t(c.readArticle)}</span>
              </a>
            </article>
          )}
          <div>
            <ul className="c1-posts [border-top:1px_solid_var(--teal-15)]">
              {posts.map((a) => <PostRow key={a.id} site={site} article={a} categories={categories} />)}
            </ul>
            <p className="c1-journal__empty hidden py-[32px] text-[15px] opacity-[.7] [&.show]:block" data-journal-empty>{t(c.empty)}</p>
            <a className={`${link.base} c1-journal__all mt-[40px]`} href={routes.journal(site.locale)}>{t(c.allLink)}<Icon name="arrow-right" className={flip} /></a>
          </div>
        </div>
      </div>
    </section>
  );
}

/** .c1-tabs (filter buttons and, on list pages, category/pagination links). */
export const tabs = "c1-tabs flex gap-[6px] flex-wrap [&_button]:h-[40px] [&_button]:px-[16px] [&_button]:text-[14px] [&_button]:[border:1px_solid_var(--teal-15)] [&_button]:[transition:background_.3s,color_.3s,border-color_.3s] [&_button:not([aria-pressed=true]):hover]:[border-color:var(--teal-50)] [&_button[aria-pressed=true]]:bg-teal [&_button[aria-pressed=true]]:text-sand [&_button[aria-pressed=true]]:[border-color:var(--teal)]";

/** .c1-tabs look for real links (journal list pages): same rules as the filter buttons. */
export const tabLinks = "c1-tabs flex gap-[6px] flex-wrap [&_a]:inline-flex [&_a]:items-center [&_a]:h-[40px] [&_a]:px-[16px] [&_a]:text-[14px] [&_a]:[border:1px_solid_var(--teal-15)] [&_a]:[transition:background_.3s,color_.3s,border-color_.3s] [&_a:not([aria-current=page]):hover]:[border-color:var(--teal-50)] [&_a[aria-current=page]]:bg-teal [&_a[aria-current=page]]:text-sand [&_a[aria-current=page]]:[border-color:var(--teal)]";

/** li.c1-post */
export function PostRow({ site, article: a, categories }: { site: SiteData; article: JournalItem; categories: Category[] }) {
  const t = makeT(site.locale);
  const L = (s: string) => ({ ar: s, en: s });
  return (
    <li className="c1-post [&_a]:grid [&_a]:grid-cols-[minmax(0,1fr)_32px] [&_a]:gap-[16px] [&_a]:items-center [&_a]:py-[26px] [&_a]:px-0 [&_a]:[border-bottom:1px_solid_var(--teal-15)] [&_h3]:mt-[8px] [&_h3]:text-[21px] [&_h3]:font-[400] [&_h3]:leading-[1.4] [&_h3]:[transition:color_.3s] [&_a:hover_h3]:text-teal [&_i]:text-[22px] [&_i]:text-teal [&_i]:[transition:transform_.5s_var(--ease)] rtl:[&_i]:[transform:scaleX(-1)] [&_a:hover_i]:[transform:translateX(6px)] rtl:[&_a:hover_i]:[transform:scaleX(-1)_translateX(6px)]" data-cat={a.categoryKey}>
      <a href={routes.article(site.locale, a.slug)}><span><span className="c1-meta block mt-0 text-[13px] opacity-[.65]">{t(L(articleMeta(site, a, categories)))}</span><h3>{t(L(a.title))}</h3></span><Icon name="arrow-right" /></a>
    </li>
  );
}

type Faq = { id: string; question: string; shortAnswer: string };

/** section.c1-faq */
export function FaqSection({ site, faqs, as = "h2", heading }: { site: SiteData; faqs: Faq[]; as?: "h1" | "h2"; heading?: Localized }) {
  const t = makeT(site.locale);
  const c = site.sections.faq as unknown as { h2: Localized };
  const L = (s: string) => ({ ar: s, en: s });
  const H = as;
  return (
    <section className="c1-faq py-section" id="c1-faq">
      <div className={`${wrap} grid grid-cols-[minmax(0,4fr)_minmax(0,7fr)] gap-[64px] max-860:grid-cols-[1fr] max-860:gap-[32px]`}>
        <H className="sticky top-[110px] [align-self:start] max-860:static text-[clamp(34px,3.6vw,52px)] font-[300] tracking-[-.03em] text-teal" data-fade>{t(heading ?? c.h2)}</H>
        <div className="[&_details]:[border-bottom:1px_solid_var(--teal-15)] [&_summary]:[list-style:none] [&_summary]:cursor-pointer [&_summary]:py-[26px] [&_summary]:px-0 [&_summary]:flex [&_summary]:justify-between [&_summary]:gap-[24px] [&_summary]:text-[20px] [&_summary_i]:text-teal [&_summary_i]:[transition:transform_.4s_var(--ease)] [&_details[open]:not([data-closing])_summary_i]:[transform:rotate(45deg)] [&_details_p]:pb-[28px] [&_details_p]:text-[16px] [&_details_p]:leading-[1.8] [&_details_p]:max-w-[60ch] [&_details_p]:opacity-[.85]">
          {faqs.map((f) => (
            <details key={f.id} data-faq><summary><span>{t(L(f.question))}</span><Icon name="plus" /></summary><p>{t(L(f.shortAnswer))}</p></details>
          ))}
        </div>
      </div>
    </section>
  );
}
