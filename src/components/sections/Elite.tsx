import { mediaImg } from "@/lib/media-url";
import { flip, h2, link, ln, wrap } from "@/components/c1/styles";
import { fill, makeT, type Localized } from "@/components/c1/t";
import { Icon } from "@/components/c1/icons";
import type { SiteData } from "@/server/content/site";

type Highlight = { techniqueId: string; title: Localized; text: Localized };
type ShotContent = { label: Localized; titleLines: string[]; lead: Localized; imageId: string };

/**
 * section.c1-shot: the signature technique block. Reused as the technique page hero (as="h1"),
 * where its image is the LCP element: loaded eagerly with high priority instead of lazily.
 */
export function EliteShot({ site, highlights, content, id = "c1-shot", as = "h2" }: { site: SiteData; highlights: Highlight[]; content: ShotContent; id?: string; as?: "h1" | "h2" }) {
  const t = makeT(site.locale);
  const image = site.media[content.imageId];
  const Heading = as;
  return (
    <section className="c1-shot bg-teal text-sand py-section-shot px-0 overflow-hidden" id={id}>
      <div className={`${wrap} grid grid-cols-[minmax(0,7fr)_minmax(0,4fr)] gap-[clamp(32px,6vw,96px)] [align-items:end] max-860:grid-cols-[1fr]`}>
        <div>
          <span className="c1-shot__label text-[14px] opacity-[.7] mb-[24px] block">{t(content.label)}</span>
          <Heading className="text-[clamp(64px,12vw,200px)] leading-[.88] font-[300] tracking-[-.05em] ar:leading-[1.15] ar:text-[clamp(60px,10vw,170px)] [&_em]:not-italic [&_em]:font-[600] [&_em]:block">
            {content.titleLines.map((line, i) => (
              <span key={i} className={ln}><span>{i === content.titleLines.length - 1 && content.titleLines.length > 1 ? <em>{line}</em> : line}</span></span>
            ))}
          </Heading>
          <p className="c1-shot__lead text-[clamp(20px,1.8vw,26px)] leading-[1.5] font-[300] mt-[40px] max-w-[30ch]" data-fade>{t(content.lead)}</p>
        </div>
        <figure className="c1-shot__figure aspect-[3/4] overflow-hidden relative bg-white max-860:aspect-[4/5] max-860:max-h-[480px] max-860:w-full" data-parallax>
          <img className="w-full h-full object-cover object-[50%_50%]" {...mediaImg(image, "shotFigure")} alt="" aria-hidden="true" {...(as === "h1" ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} />
        </figure>
        {highlights.length > 0 && (
          <ul className="c1-shot__nots [grid-column:1/-1] grid grid-cols-[repeat(3,1fr)] mt-[clamp(48px,8vh,96px)] [border-top:1px_solid_var(--sand-20)] max-860:grid-cols-[1fr] [&_li]:pt-[28px] [&_li]:pb-0 [&_li]:ps-0 [&_li]:pe-[24px] [&_li]:text-[15px] [&_li]:leading-[1.6] [&_li]:opacity-[.85] [&_strong]:block [&_strong]:font-[500] [&_strong]:text-[22px] [&_strong]:mb-[6px] [&_strong]:opacity-100" data-stagger>
            {highlights.map((h, i) => <li key={i}><strong>{t(h.title)}</strong>{t(h.text)}</li>)}
          </ul>
        )}
      </div>
    </section>
  );
}

type Technique = SiteData["techniques"][number];

/** section.c1-index: the Elite family accordion and the comparison table. */
export function EliteIndex({ site, quizHref = "#c1-quiz" }: { site: SiteData; quizHref?: string }) {
  const t = makeT(site.locale);
  const ui = site.ui;
  const c = site.sections.index as unknown as { h2: Localized; note: Localized };
  const cmp = site.sections.compare as unknown as { h2: Localized; headers: Localized[]; coreBadge: Localized; foot: Localized; quizLink: Localized };
  const family = site.techniques.filter((x) => !x.isCore);
  return (
    <section className="c1-index py-section [&_h2]:text-[clamp(34px,4vw,60px)] [&_h2]:font-[300] [&_h2]:tracking-[-.03em] [&_h2]:text-teal [&_h2]:max-w-[18ch] [&_h2]:leading-[1.1] ar:[&_h2]:leading-[1.5]" id="c1-index">
      <div className={wrap}>
        <h2 data-fade>{t(c.h2)}</h2>
        <div className="c1-index__list mt-[64px] [border-top:1px_solid_var(--teal-15)]">
          {family.map((x) => <IndexRow key={x.id} technique={x} site={site} />)}
        </div>
        <p className="c1-note mt-[32px] text-[13px] opacity-[.65] max-w-[70ch] leading-[1.6]">{t(c.note)}</p>
        <CompareTable site={site} content={cmp} quizHref={quizHref} ui={ui} />
      </div>
    </section>
  );
}

function IndexRow({ technique: x, site }: { technique: Technique; site: SiteData }) {
  const t = makeT(site.locale);
  const L = (s: string) => ({ ar: s, en: s });
  return (
    <div className="c1-row group/row [border-bottom:1px_solid_var(--teal-15)]">
      <button className="c1-row__head group/head w-full grid grid-cols-[minmax(0,1fr)_auto_48px] gap-[24px] items-baseline py-[30px] px-0 text-start max-760:grid-cols-[1fr_40px]" aria-expanded="false">
        <span className="c1-row__name text-[clamp(30px,4.4vw,68px)] font-[300] tracking-[-.03em] text-teal [transition:transform_.6s_var(--ease)] group-hover/head:[transform:translateX(14px)] rtl:group-hover/head:[transform:translateX(-14px)]">{x.brandName}</span>
        <span className="c1-row__tag text-[14px] opacity-[.7] max-760:hidden">{t(L(x.tag))}</span>
        <Icon name="plus" className="c1-row__icon text-[26px] text-teal [transition:transform_.5s_var(--ease)] [justify-self:end] group-[.is-open]/row:[transform:rotate(45deg)]" />
      </button>
      <div className="c1-row__body h-0 overflow-hidden">
        <div className="c1-row__inner grid grid-cols-[minmax(0,6fr)_minmax(0,5fr)] gap-[48px] pt-0 px-0 pb-[40px] max-760:grid-cols-[1fr] max-760:gap-[20px] [&_p]:text-[18px] [&_p]:leading-[1.7] [&_p]:max-w-[52ch] [&_ul]:text-[15px] [&_ul]:leading-[2] [&_ul]:opacity-[.8] [&_ul_li]:before:content-['+_'] [&_ul_li]:before:text-teal">
          <p>{t(L(x.description))}</p>
          <ul>{x.bullets.map((b, i) => <li key={i}>{t(L(b))}</li>)}</ul>
        </div>
      </div>
    </div>
  );
}

/** `heading={false}` on the compare page, where the page title already says it. */
export function CompareTable({ site, content: cmp, quizHref, ui, id = "c1-compare", heading = true }: { site: SiteData; content: { h2: Localized; headers: Localized[]; coreBadge: Localized; foot: Localized; quizLink: Localized }; quizHref: string; ui: Record<string, string>; id?: string; heading?: boolean }) {
  const t = makeT(site.locale);
  const L = (s: string | undefined) => ({ ar: s ?? "", en: s ?? "" });
  const yes = <span className="c1-yes inline-flex items-center gap-[6px] text-teal"><Icon name="check" />{t(L(ui["compare.yes"]))}</span>;
  const no = <span className="c1-no opacity-[.45]">{t(L(ui["compare.no"]))}</span>;
  return (
    <div className="c1-compare mt-[clamp(80px,12vh,140px)] [&_th]:text-start [&_th]:py-[22px] [&_th]:px-[16px] [&_th]:align-middle [&_th]:[border-bottom:1px_solid_var(--teal-15)] [&_th]:text-[15px] [&_th]:leading-[1.55] [&_td]:text-start [&_td]:py-[22px] [&_td]:px-[16px] [&_td]:align-middle [&_td]:[border-bottom:1px_solid_var(--teal-15)] [&_td]:text-[15px] [&_td]:leading-[1.55] [&_thead_th]:text-[13px] [&_thead_th]:font-[400] [&_thead_th]:opacity-[.6] [&_thead_th]:py-[16px] [&_tbody_th]:text-[24px] [&_tbody_th]:font-[300] [&_tbody_th]:text-teal [&_tbody_th]:tracking-[-.02em] [&_tbody_th]:whitespace-nowrap [&_tbody_th_small]:block [&_tbody_th_small]:mt-[2px] [&_tbody_th_small]:text-[12px] [&_tbody_th_small]:text-teal-ink [&_tbody_th_small]:opacity-[.6] [&_tbody_th_small]:tracking-[0] [&_tr.is-core]:bg-sand-soft" id={id}>
      {heading && <h2 className={h2} data-fade>{t(cmp.h2)}</h2>}
      <div className="c1-compare__scroll mt-[48px] overflow-x-auto overflow-y-hidden [border-top:1px_solid_var(--teal)]" data-fade>
        <table className="w-full min-w-[880px] border-collapse">
          <thead><tr>{cmp.headers.map((h, i) => <th key={i} scope="col">{t(h)}</th>)}</tr></thead>
          <tbody>
            {site.techniques.map((x) => (
              <tr key={x.id} className={x.isCore ? "is-core" : undefined}>
                <th scope="row">{x.brandName}{x.isCore && <span className="core inline-block ms-[10px] py-[2px] px-[8px] text-[11px] tracking-[.04em] bg-teal text-sand align-middle">{t(cmp.coreBadge)}</span>}<small>{t(L(x.label ?? x.tag))}</small></th>
                <td>{t(L(x.bestSuitedFor))}</td>
                <td>{t(L(x.goal))}</td>
                <td><span className="c1-lvl inline-flex gap-[4px] [&_i]:w-[10px] [&_i]:h-[10px] [&_i]:[border:1px_solid_var(--teal)] [&_i.on]:bg-teal" aria-label={fill(ui["compare.intensity"] ?? "{n} of 3", { n: x.intensity }, site.locale)}>{[1, 2, 3].map((n) => <i key={n} className={n <= x.intensity ? "on" : undefined} />)}</span></td>
                <td>{x.bodyContouring ? yes : no}</td>
                <td>{x.chronicConditions === "suitable" ? yes : t(L(ui["compare.chronic.after_assessment"]))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="c1-compare__foot mt-[24px] flex justify-between items-center gap-[24px] flex-wrap [&_p]:text-[13px] [&_p]:opacity-[.65] [&_p]:max-w-[60ch] [&_p]:leading-[1.6]">
        <p>{t(cmp.foot)}</p>
        <a className={link.base} href={quizHref}>{t(cmp.quizLink)}<Icon name="arrow-right" className={flip} /></a>
      </div>
    </div>
  );
}
