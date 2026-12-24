import { routes } from "@/lib/routes";
import { navHref } from "@/lib/nav";
import { mediaImg } from "@/lib/media-url";
import { btn, flip, link, srOnly, wrap } from "@/components/c1/styles";
import { makeT, pick, type Localized } from "@/components/c1/t";
import { Icon, WaIcon } from "@/components/c1/icons";
import { displayPhone, liveSocials, readContacts, readMorePhones, telLink, waLink } from "@/lib/content/settings";
import type { SiteData } from "@/server/content/site";

type ClosingContent = { quote: Localized; name: Localized; title: Localized; book: Localized; whatsapp: Localized; faceAlt: Localized; faceImageId: string };
type FooterContent = {
  logoAlt: string; logoId: string; brandText: Localized; whatsapp: Localized; call: Localized; columns: Localized[];
  disclaimer: { label: Localized; text: Localized }; socials: string[]; copyright: Localized; privacy: Localized;
  clinicDays: Record<string, Localized>;
};

/** section.c1-close: signature + footer (reference DOM). */
export function Closing({ site, onHome }: { site: SiteData; onHome: boolean }) {
  const { locale } = site;
  const t = makeT(locale);
  const c = site.sections.closing as unknown as ClosingContent;
  const f = site.sections.footer as unknown as FooterContent;
  // Contacts and socials come from settings; anything empty is not rendered (plan v0.5, decision 3).
  const contacts = readContacts(site.settings);
  const wa = waLink(contacts.whatsappE164);
  const tel = telLink(contacts.phoneE164);
  const morePhones = readMorePhones(site.settings);
  const socials = liveSocials(site.settings);
  const ui = site.ui;
  const L = (x: string | undefined) => ({ ar: x ?? "", en: x ?? "" });
  const phonePlaceholder = (site.settings["booking.copy"] as { contact?: { phonePlaceholder?: string } } | undefined)?.contact?.phonePlaceholder ?? "";
  const face = site.media[c.faceImageId];
  const logo = site.media[f.logoId];
  const navHrefFor = (n: SiteData["nav"][number]) => navHref(n, locale, onHome, site.techniqueSlugs);
  const footerLinks = (loc: string) => site.nav.filter((n) => n.location === loc);

  return (
    <section className="c1-close bg-teal-ink text-sand pt-section-close pb-[48px] px-0">
      <div className={wrap}>
        <figure className="c1-sig flex flex-col items-center text-center" data-sig>
          <div className="c1-sig__face face-crop w-[96px] h-[96px] rounded-circle overflow-hidden bg-sand [&_img]:w-full [&_img]:h-full [&_img]:object-cover [&_img]:object-[50%_12%] [&_img]:[transform:scale(var(--z,1.85))] [&_img]:origin-[50%_20%]" style={{ ["--z" as string]: "1.85" }}>
            <img {...mediaImg(face, "closingFace")} alt={pick(c.faceAlt, locale)} />
          </div>
          <blockquote className="c1-sig__quote mt-[40px] max-w-[22ch] [text-wrap:balance] text-[clamp(36px,4.6vw,72px)] font-[300] leading-[1.15] tracking-[-.03em] ar:leading-[1.6] ar:max-w-[20ch]">{t(c.quote)}</blockquote>
          <figcaption className="c1-sig__name mt-[36px] flex flex-col gap-[4px] [&_b]:font-[500] [&_b]:text-[17px] [&_span]:text-[14px] [&_span]:opacity-[.65]">
            <b>{t(c.name)}</b>
            <span>{t(c.title)}</span>
          </figcaption>
          <div className="c1-sig__cta mt-[44px] flex flex-wrap justify-center items-center gap-[28px]">
            <button className={btn.closing} data-book>{t(c.book)}<Icon name="arrow-right" className={flip} /></button>
            {wa && <a className={link.base} data-wa href={wa} target="_blank" rel="noopener"><WaIcon />{t(c.whatsapp)}</a>}
          </div>
        </figure>

        <footer className="c1-foot mt-foot-gap text-[14px] [&_h4]:text-[13px] [&_h4]:font-[400] [&_h4]:opacity-[.55] [&_h4]:mb-[16px] [&_li]:py-[5px] [&_li_a]:opacity-[.85] [&_li_a]:[transition:opacity_.3s] [&_li_a]:text-start [&_li_button]:opacity-[.85] [&_li_button]:[transition:opacity_.3s] [&_li_button]:text-start [&_li_a:hover]:opacity-100 [&_li_button:hover]:opacity-100 [&_li_small]:block [&_li_small]:text-[12px] [&_li_small]:opacity-[.55] [&_li_small]:mt-[2px]">
          <div className="c1-foot__top grid grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))_minmax(0,1.6fr)] gap-[40px] pt-[48px] [border-top:1px_solid_var(--sand-20)] max-1100:grid-cols-[repeat(3,minmax(0,1fr))] max-560:grid-cols-[1fr_1fr]">
            <div className="c1-foot__brand max-1100:[grid-column:1/-1] [&_img]:h-[52px] [&_img]:w-auto [&_p]:mt-[20px] [&_p]:leading-[1.7] [&_p]:opacity-[.65] [&_p]:max-w-[30ch]">
              <img {...mediaImg(logo, "footerLogo")} alt={f.logoAlt} />
              <p>{t(f.brandText)}</p>
              {(wa || tel || morePhones.length > 0) && <div className="c1-foot__contact mt-[20px] flex flex-col gap-[8px] [&_a]:inline-flex [&_a]:items-center [&_a]:gap-[10px] [&_a]:opacity-[.85] [&_a:hover]:opacity-100">
                {wa && <a data-wa href={wa} target="_blank" rel="noopener"><WaIcon />{t(f.whatsapp)}</a>}
                {tel && <a data-tel href={tel}><Icon name="phone" />{t(f.call)} <span dir="ltr">{displayPhone(contacts.phoneE164!)}</span></a>}
                {morePhones.map((n) => <a key={n} href={telLink(n)!}><Icon name="phone" /><span dir="ltr">{displayPhone(n)}</span></a>)}
              </div>}
            </div>
            <div><h4>{t(f.columns[0])}</h4><ul>
              {footerLinks("footer_techniques").map((n) => <li key={n.id}><a href={navHrefFor(n)}>{n.label[locale]}</a></li>)}
            </ul></div>
            <div><h4>{t(f.columns[1])}</h4><ul>
              {site.clinics.map((cl) => (
                <li key={cl.id}><button data-book data-clinic={cl.key}>{t(null, cl.name)}<small>{t(f.clinicDays[cl.key])}</small></button></li>
              ))}
            </ul></div>
            <div><h4>{t(f.columns[2])}</h4><ul>
              {footerLinks("footer_explore").map((n) => <li key={n.id}><a href={navHrefFor(n)}>{t(n.label)}</a></li>)}
            </ul></div>
            <form className="c1-news max-1100:[grid-column:1/-1] [&_p]:leading-[1.6] [&_p]:opacity-[.65] [&_p]:mb-[16px] [&_p]:max-w-[34ch]" data-c1-news noValidate>
              {/* v0.6: "leave your number" in the reference newsletter block (same markup and styling). */}
              <h4>{t(L(ui["lead.title"]))}</h4>
              <p>{t(L(ui["lead.text"]))}</p>
              <div className="c1-news__row flex [border-bottom:1px_solid_var(--sand-60)] focus-within:[border-color:var(--sand)] [&_label]:flex-1">
                <label><span className={srOnly}>{ui["lead.label"]}</span><input className="w-full h-[48px] [border:0] bg-transparent text-sand text-[15px] [outline:none] placeholder:text-sand-55" type="tel" name="phone" inputMode="tel" autoComplete="tel" placeholder={phonePlaceholder} dir="ltr" /></label>
                <button className="px-[4px] text-[14px] inline-flex items-center gap-[8px] text-sand" type="submit">{t(L(ui["lead.submit"]))}<Icon name="arrow-right" className={flip} /></button>
              </div>
              {/* Honeypot (plan 10.2): visually hidden, skipped by keyboard and screen readers. */}
              <input className={srOnly} name="website" tabIndex={-1} aria-hidden="true" autoComplete="off" defaultValue="" />
              {/* The consent note sits in the existing message line, so the block keeps its height. */}
              <span className="c1-news__msg block min-h-[1.4em] mt-[10px] text-[13px] [&.err]:text-error-on-dark" aria-live="polite" data-consent={ui["lead.consent"]}>{ui["lead.consent"]}</span>
            </form>
          </div>
          <div className="c1-foot__bottom mt-[64px] pt-[24px] [border-top:1px_solid_var(--sand-20)] flex justify-between gap-[24px] flex-wrap text-[13px] max-560:pb-[70px] [&_p]:opacity-[.55] [&_p]:max-w-[70ch] [&_p]:leading-[1.6] [&_nav]:flex [&_nav]:gap-[22px] [&_nav]:opacity-[.8] [&_strong]:font-[500] [&_strong]:opacity-100">
            <p>{t(null, <><strong>{f.disclaimer.label[locale]}</strong> {f.disclaimer.text[locale]}</>)}</p>
            {socials.length > 0 && <nav>{socials.map((x) => <a key={x.name} href={x.url} target="_blank" rel="noopener me">{x.name}</a>)}</nav>}
            <span>{t(f.copyright)} · <a href={routes.legal(locale, "privacy")}>{t(f.privacy)}</a></span>
          </div>
        </footer>
      </div>
    </section>
  );
}

export type { FooterContent, ClosingContent };
