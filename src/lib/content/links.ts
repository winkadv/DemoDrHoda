/**
 * Contact links (plan v0.5, decision 3). Kept free of heavy imports: it runs in the public browser
 * bundle (booking overlay), where nothing else from the settings schema is needed.
 */
const E164 = /^\+[1-9]\d{7,14}$/;

/** https://wa.me/<digits>, or null when there is no number (the caller then renders nothing). */
export function waLink(e164: string | null | undefined, text?: string): string | null {
  if (!e164 || !E164.test(e164)) return null;
  return `https://wa.me/${e164.slice(1)}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function telLink(e164: string | null | undefined): string | null {
  return e164 && E164.test(e164) ? `tel:${e164}` : null;
}
