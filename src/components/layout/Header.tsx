import type { Locale } from "@/lib/i18n/locales";
import { routes } from "@/lib/routes";
import { navHref } from "@/lib/nav";
import { mediaImg } from "@/lib/media-url";
import { btn, wrap } from "@/components/c1/styles";
import { makeT, type Localized } from "@/components/c1/t";
import { Icon } from "@/components/c1/icons";
import type { SiteData } from "@/server/content/site";

type NavItem = SiteData["nav"][number];
export type Chrome = { logoId: string; logoMarkId: string; whatsappFabLabel: string; nav: { logoAlt: string; book: Localized; langEn: string; langAr: string; menuLabel: string; closeLabel: string } };

/** header.c1-nav + .c1-mm (reference DOM). Behavior is attached by the C1Runtime client island. */
export function Header({ site, onHome, alternates }: { site: SiteData; onHome: boolean; alternates: Record<Locale, string> }) {
  const { locale } = site;
  const t = makeT(locale);
  const settings = site.settings.chrome as Chrome;
  const chrome = settings.nav;
  const items = (location: string) => site.nav.filter((n: NavItem) => n.location === location);
  const href = (n: NavItem) => navHref(n, locale, onHome, site.techniqueSlugs);
  const logo = site.media[settings.logoId];

  return (
    <>
      <header className="c1-nav fixed z-nav [inset:0_0_auto_0] h-nav [transition:background_.5s,border-color_.5s] [border-bottom:1px_solid_transparent] [&.is-solid]:[background:rgba(234,216,197,.92)] [&.is-solid]:[backdrop-filter:blur(10px)] [&.is-solid]:[border-color:var(--teal-15)]">
        <div className={`${wrap} h-full grid grid-cols-[1fr_auto_1fr] items-center max-1180:grid-cols-[auto_1fr_auto]`}>
          <nav className="c1-nav__links flex gap-[26px] text-[14px] whitespace-nowrap [&_a]:opacity-[.75] [&_a]:[transition:opacity_.3s] [&_a:hover]:opacity-100 max-1180:hidden" aria-label="Primary">
            {items("header").map((n) => (
              <a key={n.id} href={href(n)}>{t(n.label)}</a>
            ))}
          </nav>
          <a className="c1-nav__logo [&_img]:h-[42px] [&_img]:w-auto max-1180:order-[-1]" href={onHome ? "#c1" : routes.home(locale)} aria-label={chrome.logoAlt}>
            <img {...mediaImg(logo, "navLogo")} alt={chrome.logoAlt} />
          </a>
          <div className="c1-nav__end flex justify-end items-center gap-[22px]">
            <div className="c1-lang text-[14px] flex gap-[6px] items-center [&_button]:opacity-[.45] [&_button]:py-[4px] [&_button]:px-[2px] [&_button[aria-pressed=true]]:opacity-100 [&_button[aria-pressed=true]]:[border-bottom:1px_solid_currentColor]" data-lang-switch>
              <button data-set-lang="en" data-href={alternates.en} aria-pressed={locale === "en"}>{chrome.langEn}</button>
              <span aria-hidden="true">/</span>
              <button data-set-lang="ar" data-href={alternates.ar} aria-pressed={locale === "ar"}>{chrome.langAr}</button>
            </div>
            <button className={`${btn.nav} max-1180:hidden`} data-book>{t(chrome.book)}</button>
            <button className="c1-menu-btn hidden text-[26px] max-1180:block" data-c1-menu aria-label={chrome.menuLabel} aria-expanded="false"><Icon name="list" /></button>
          </div>
        </div>
      </header>

      {/* Always laid out; site.css (.c1-mm) reveals it from the menu button and staggers the items by --i. */}
      <div className="c1-mm fixed inset-0 z-menu bg-teal text-sand pt-[100px] px-[var(--pad)] pb-[40px] flex flex-col gap-[8px] [&_a]:text-[34px] [&_a]:font-[300] [&_a]:py-[8px]" data-c1-mm>
        <button className="c1-mm__x absolute top-[22px] end-[var(--pad)] text-[28px]" data-c1-menu-close aria-label={chrome.closeLabel}><Icon name="x" /></button>
        {items("mobile").map((n, i) => (
          <a key={n.id} data-c1-menu-close href={href(n)} style={{ "--i": i } as React.CSSProperties}>{t(n.label)}</a>
        ))}
        <button className={btn.menu} data-book data-c1-menu-close style={{ "--i": items("mobile").length } as React.CSSProperties}>{t(chrome.book)}</button>
      </div>
    </>
  );
}
