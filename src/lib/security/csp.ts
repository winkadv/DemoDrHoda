import { mediaOrigin } from "@/lib/site-url";

/**
 * Content Security Policy (plan 10.2, Phase 7). Built at request time because the media host comes
 * from runtime settings (CLOUDINARY_URL, or SITE_URL / MEDIA_URL).
 *
 * Public pages are cached (ISR and Cloudflare), so a per-request nonce is impossible there: their
 * scripts are limited to this origin plus inline scripts (Next.js streams page data inline), which
 * is the documented trade-off. The admin is never cached, so it gets a strict per-request nonce with
 * 'strict-dynamic': no inline or foreign script can run there. The admin embeds live previews of the
 * public site, so its frame-src and the public frame-ancestors allow this origin only.
 */
export interface CspInput { siteUrl: string; mediaUrl?: string; nonce?: string; dev?: boolean }

const origin = (u: string) => { try { return new URL(u).origin; } catch { return ""; } };

function base(i: CspInput) {
  const media = origin(mediaOrigin(i.siteUrl, i.mediaUrl));
  const https = i.siteUrl.startsWith("https://");
  return { media, https };
}

const join = (d: Record<string, string[]>, upgrade: boolean) =>
  [...Object.entries(d).map(([k, v]) => `${k} ${v.join(" ")}`), ...(upgrade ? ["upgrade-insecure-requests"] : [])].join("; ");

export function publicCsp(i: CspInput): string {
  const { media, https } = base(i);
  return join({
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(i.dev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", ...(media ? [media] : [])],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'"],
    "media-src": ["'self'", ...(media ? [media] : [])],
    "frame-src": ["'none'"],
    "frame-ancestors": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "manifest-src": ["'self'"],
    "worker-src": ["'self'", "blob:"],
  }, https);
}

export function adminCsp(i: CspInput & { nonce: string }): string {
  const { media, https } = base(i);
  return join({
    "default-src": ["'self'"],
    "script-src": ["'self'", `'nonce-${i.nonce}'`, "'strict-dynamic'", ...(i.dev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", ...(media ? [media] : [])],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'"],
    "frame-src": ["'self'"],
    "frame-ancestors": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'none'"],
    "form-action": ["'self'"],
  }, https);
}

/** 128-bit random nonce, base64 (works in the Edge and Node runtimes). */
export function newNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}
