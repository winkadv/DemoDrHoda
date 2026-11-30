import type { Locale } from "@/lib/i18n/locales";
import { routes } from "@/lib/routes";
import { SiteShell } from "@/components/layout/SiteShell";
import { PageIntro } from "@/components/templates/Inner";
import { LocaleSwitch } from "@/components/features/LocaleSwitch";
import { flip, link } from "@/components/c1/styles";
import { Icon } from "@/components/c1/icons";
import { getSiteData } from "@/server/content/site";

/**
 * Localized 404 (decision 5), built from existing components; the status stays 404. Both language
 * versions come from cached data and the URL language picks one, so every page stays static.
 */
async function View({ locale }: { locale: Locale }) {
  const site = await getSiteData(locale);
  const ui = site.ui;
  return (
    <>
      <title>{ui["notFound.title"]}</title>
      <meta name="robots" content="noindex" />
      <SiteShell site={site} onHome={false} alternates={{ ar: routes.home("ar"), en: routes.home("en") }}>
        <PageIntro locale={locale} title={ui["notFound.title"] ?? ""} lead={ui["notFound.text"]}>
          <p className="mt-[40px] pb-section">
            <a className={link.base} href={routes.home(locale)}><span className={locale}>{ui["notFound.home"]}</span><Icon name="arrow-right" className={flip} /></a>
          </p>
        </PageIntro>
      </SiteShell>
    </>
  );
}

export default function NotFound() {
  return <LocaleSwitch ar={<View locale="ar" />} en={<View locale="en" />} />;
}
