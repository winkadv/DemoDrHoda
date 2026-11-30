import { WaIcon } from "@/components/c1/icons";
import { readContacts, waLink } from "@/lib/content/settings";
import type { SiteData } from "@/server/content/site";
import type { Chrome } from "./Header";

/**
 * a.c1-wa: floating WhatsApp button; C1Runtime toggles .is-on on scroll (reference DOM).
 * Not rendered while the WhatsApp number is empty (plan v0.5, decision 3).
 */
export function WhatsAppFab({ site }: { site: SiteData }) {
  const href = waLink(readContacts(site.settings).whatsappE164);
  if (!href) return null;
  const label = (site.settings.chrome as Chrome).whatsappFabLabel;
  return (
    <a
      className="c1-wa fixed z-fab bottom-[22px] start-[22px] w-[58px] h-[58px] rounded-circle grid place-items-center bg-wa [box-shadow:var(--shadow-wa-fab)] opacity-0 [transform:translateY(12px)_scale(.9)] pointer-events-none [transition:opacity_.4s_var(--ease),transform_.4s_var(--ease),background_.3s] [&.is-on]:opacity-100 [&.is-on]:[transform:none] [&.is-on]:pointer-events-auto [&:hover]:bg-wa-hover [&.is-on:hover]:[transform:scale(1.06)] [&:not(.is-on):hover]:[transform:scale(1.06)]"
      data-wa
      data-c1-wa
      href={href}
      target="_blank"
      rel="noopener"
      aria-label={label}
    >
      <WaIcon className="wa-ico w-[30px] h-[30px] fill-white flex-none" />
    </a>
  );
}
