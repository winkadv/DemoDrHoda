import type { Metadata } from "next";
import type { Locale } from "@/lib/i18n/locales";
import { routes } from "@/lib/routes";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbs, clinic as clinicNode, faqPage, ids, webPage } from "@/lib/seo/jsonld";
import { readContacts, telLink, waLink } from "@/lib/content/settings";
import { SiteShell } from "@/components/layout/SiteShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { FaqSection } from "@/components/sections/Later";
import { CredsStrip, PageIntro, TechniqueLinks } from "@/components/templates/Inner";
import { flip, h2, link, wrap } from "@/components/c1/styles";
import { makeT } from "@/components/c1/t";
import { Icon, WaIcon } from "@/components/c1/icons";
import { getSiteData } from "@/server/content/site";
import { localeFrom, seoContext } from "@/server/content/page";
import { redirectOrNotFound } from "@/server/content/redirects";
import * as c from "@/server/content/cached";

export const revalidate = 86400;
export function generateStaticParams() { return []; }
type Props = { params: Promise<{ locale: string; slug: string }> };

async function load(params: Props["params"]) {
  const locale = await localeFrom(params);
  const slug = decodeURIComponent((await params).slug);
  const site = await getSiteData(locale);
  const clinic = site.clinics.find((x) => x.slug === slug);
  if (!clinic) return redirectOrNotFound(routes.clinic(locale, slug));
  const [ar, en] = await Promise.all([c.getClinics("ar"), c.getClinics("en")]);
  const alt = (l: Locale, list: typeof ar) => { const x = list.find((y) => y.key === clinic.key); return x ? routes.clinic(l, x.slug) : routes.clinics(l); };
  return { locale, site, clinic, alternates: { ar: alt("ar", ar), en: alt("en", en) } };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, site, clinic, alternates } = await load(params);
  const { siteUrl, brand } = await seoContext(site);
  return buildMetadata({ siteUrl, locale, alternates, brand, title: clinic.metaTitle ?? clinic.name, description: clinic.metaDescription ?? clinic.description });
}

/**
 * One clinic (plan 3.5): the .c1-clinic content enlarged, with the admin-managed contacts. The
 * clinic's own numbers win over the global ones; empty numbers hide their links (plan v0.5).
 */
export default async function ClinicPage({ params }: Props) {
  const { locale, site, clinic: cl, alternates } = await load(params);
  const t = makeT(locale);
  const L = (s: string | null | undefined) => ({ ar: s ?? "", en: s ?? "" });
  const ui = site.ui;
  const [{ siteUrl, graph, brand }, clinicsPage, techniquesPage, faqs] = await Promise.all([
    seoContext(site), c.getPage("clinics", locale), c.getPage("techniques", locale), c.getFaqs(locale, false),
  ]);
  const footer = site.sections.footer as { whatsapp: { ar: string; en: string }; call: { ar: string; en: string } };
  const global = readContacts(site.settings);
  const phone = cl.phoneE164 ?? global.phoneE164;
  const tel = telLink(phone);
  const wa = waLink(cl.whatsappE164 ?? global.whatsappE164);
  const map = cl.mapUrl ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cl.mapQuery)}`;
  const path = routes.clinic(locale, cl.slug);
  const ownFaqs = faqs.filter((f) => f.clinicId === cl.id);
  const items = site.techniques.map((x) => ({ key: x.key, href: routes.technique(locale, x.slug), brandName: x.brandName, tag: x.tag }));

  return (
    <>
      <SiteShell site={site} onHome={false} alternates={alternates}>
        <PageIntro locale={locale} eyebrow={clinicsPage?.title ?? brand} title={cl.name} lead={cl.description}>
          <div className="c1-clinic__actions mt-[40px] flex flex-wrap gap-[8px_24px]">
            <button className={link.base} data-book data-clinic={cl.key}>{t(L(ui["clinic.choose"]))}<Icon name="arrow-right" className={flip} /></button>
            <a className={link.base} href={map} target="_blank" rel="noopener"><Icon name="map-pin" />{t(L(ui["clinic.directions"]))}</a>
            {tel && <a className={link.base} data-tel href={tel}><Icon name="phone" />{t(footer.call)}</a>}
            {wa && <a className={link.base} data-wa href={wa} target="_blank" rel="noopener"><WaIcon />{t(footer.whatsapp)}</a>}
            {cl.gbpUrl && <a className={link.base} href={cl.gbpUrl} target="_blank" rel="noopener">{t(L(ui["clinic.profile"]))}</a>}
          </div>
        </PageIntro>
        <CredsStrip locale={locale} label={cl.name} items={[
          { k: L(ui["clinic.days"]), v: t(L(cl.daysLabel)) },
          { k: L(ui["clinic.appointments"]), v: t(L(cl.hoursLabel)) },
          ...(cl.address ? [{ k: L(ui["clinic.address"]), v: t(L(cl.address)) }] : []),
          ...(phone ? [{ k: footer.call, v: <a href={tel!} dir="ltr">{phone}</a> }] : []),
        ]} />
        <section className="c1-index py-section">
          <div className={wrap}>
            <h2 className={`${h2} mb-[48px]`}>{t(L(techniquesPage?.title))}</h2>
            <TechniqueLinks locale={locale} items={items} />
          </div>
        </section>
        {ownFaqs.length > 0 && <FaqSection site={site} faqs={ownFaqs} />}
      </SiteShell>
      <JsonLd nodes={[
        ...graph,
        webPage(siteUrl, path, cl.name, locale, "WebPage", { about: { "@id": ids.clinic(siteUrl, cl.slug) }, mainEntity: { "@id": ids.clinic(siteUrl, cl.slug) } }),
        clinicNode({
          siteUrl, slug: cl.slug, path, name: cl.name, description: cl.description, mapUrl: cl.mapUrl, gbpUrl: cl.gbpUrl, telephone: phone,
          hours: cl.hours.map((h) => ({ weekday: h.weekday, opensAt: String(h.opensAt), closesAt: String(h.closesAt) })),
          serviceSlugs: site.techniques.map((x) => x.slug),
        }),
        ...(ownFaqs.some((f) => f.primaryPage === "clinic") ? [faqPage(siteUrl, path, locale, ownFaqs.filter((f) => f.primaryPage === "clinic").map((f) => ({ question: f.question, answer: f.shortAnswer })))] : []),
        breadcrumbs(siteUrl, [{ name: brand, path: routes.home(locale) }, { name: clinicsPage?.title ?? "", path: routes.clinics(locale) }, { name: cl.name, path }]),
      ]} />
    </>
  );
}
