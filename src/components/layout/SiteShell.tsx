import type { ReactNode } from "react";
import type { Locale } from "@/lib/i18n/locales";
import { mediaImg } from "@/lib/media-url";
import { motion } from "../../../tailwind.config";
import { Header } from "./Header";
import { Closing } from "./Closing";
import { WhatsAppFab } from "./WhatsAppFab";
import { BookingOverlay, type BookingProps } from "@/components/features/booking/BookingOverlay";
import { C1Runtime } from "@/components/features/C1Runtime";
import { readContacts } from "@/lib/content/settings";
import type { SiteData } from "@/server/content/site";

const portraitToneCurve = "0 .125 .25 .36 .46 .56 .66 .76 .91";

/**
 * The reference's page wrapper (main.concept.c1 > header, menu, content, closing, WhatsApp,
 * booking overlay). Shared by the homepage and every inner page.
 */
export function SiteShell({ site, onHome, alternates, children, overlay = true }: { site: SiteData; onHome: boolean; alternates: Record<Locale, string>; children: ReactNode; overlay?: boolean }) {
  const booking = bookingProps(site);
  return (
    <main className="concept c1 is-active block min-h-[100dvh] bg-sand text-teal-ink vars-c1 [&_section[id]]:scroll-mt-scroll-offset" id="c1" data-concept="c1">
      {/* Give pale neutral pixels less opacity while retaining warm skin tones and dark detail. */}
      <svg aria-hidden="true" width="0" height="0" className="absolute">
        <defs>
          <filter id="studio-portrait" colorInterpolationFilters="sRGB" x="0%" y="0%" width="100%" height="100%">
            <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  5.5 -3.5 -5.4 2.55 0" />
            {/* Lower bright midtones without darkening the shadows or the page background. */}
            <feComponentTransfer>
              <feFuncR type="table" tableValues={portraitToneCurve} />
              <feFuncG type="table" tableValues={portraitToneCurve} />
              <feFuncB type="table" tableValues={portraitToneCurve} />
            </feComponentTransfer>
          </filter>
        </defs>
      </svg>
      <Header site={site} onHome={onHome} alternates={alternates} />
      {children}
      <Closing site={site} onHome={onHome} />
      <WhatsAppFab site={site} />
      {/* The /book page renders the same flow inline instead (overlay=false). */}
      {overlay && <BookingOverlay {...booking} />}
      <C1Runtime
        lead={{
          success: site.ui["lead.success"] ?? "", phoneShort: site.ui["booking.error.phoneShort"] ?? "", phoneLong: site.ui["booking.error.phoneLong"] ?? "",
          rateLimited: site.ui["lead.rateLimited"] ?? "", unavailable: site.ui["booking.error.unavailable"] ?? "",
        }}
        brandColor={motion.brandColor}
        rtl={site.locale === "ar"}
        locale={site.locale}
      />
    </main>
  );
}

export function bookingProps(site: SiteData): BookingProps {
  const copy = site.settings["booking.copy"] as BookingProps["copy"];
  const shotImage = site.media[(site.sections.shot as { imageId: string }).imageId];
  return {
    locale: site.locale,
    asideImage: mediaImg(shotImage, "bookingAside"),
    copy: { ...copy, techniques: copy.techniques.filter((item) => item.value === "advise") },
    clinics: site.clinics.map((c) => ({
      key: c.key, name: c.name, shortName: c.shortName, subLabel: c.subLabel, mapQuery: c.mapQuery, mapUrl: c.mapUrl,
      weekdays: c.hours.map((h) => h.weekday), closures: c.closures.map(String), phoneE164: c.phoneE164, whatsappE164: c.whatsappE164,
    })),
    techniques: site.techniques.map((t) => ({ key: t.key, brandName: t.brandName, name: t.name, bookingSubtitle: t.bookingSubtitle })),
    conditions: site.conditions.map((c) => ({ key: c.key, label: c.label, isChronic: c.isChronic, isPregnancy: c.isPregnancy, isExclusive: c.isExclusive })),
    rules: (site.settings.booking ?? {}) as BookingProps["rules"],
    ui: site.ui,
    contacts: readContacts(site.settings),
  };
}

