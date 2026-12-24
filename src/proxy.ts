import { NextResponse, type NextRequest } from "next/server";
import { LANG_COOKIE, isLocale } from "@/lib/i18n/locales";
import { negotiateLocale } from "@/lib/i18n/negotiate";
import { CLOUDINARY_DELIVERY } from "@/lib/cloudinary";
import { adminCsp, newNonce, publicCsp } from "@/lib/security/csp";

/**
 * - "/" → remembered language, then browser language, then Arabic (plan 3.1). Never cached.
 * - "/ar/..." and "/en/..." pass through unchanged.
 * - "/admin/..." passes through with a per-request CSP nonce (Phase 7).
 * - Any other page path gets the visitor's language prefix, so unknown URLs end on the localized 404.
 * Every page response carries the Content-Security-Policy (src/lib/security/csp.ts).
 */
const env = () => ({ siteUrl: process.env.SITE_URL ?? "http://localhost:3100", mediaUrl: process.env.CLOUDINARY_URL ? CLOUDINARY_DELIVERY : process.env.MEDIA_URL, dev: process.env.NODE_ENV === "development" });

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    // Next.js reads the nonce from the request's CSP header and puts it on its own scripts.
    const csp = adminCsp({ ...env(), nonce: newNonce() });
    const headers = new Headers(request.headers);
    headers.set("Content-Security-Policy", csp);
    const response = NextResponse.next({ request: { headers } });
    response.headers.set("Content-Security-Policy", csp);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  const first = pathname.split("/")[1] ?? "";
  if (isLocale(first)) {
    const response = NextResponse.next();
    response.headers.set("Content-Security-Policy", publicCsp(env()));
    return response;
  }

  const locale = negotiateLocale(request.cookies.get(LANG_COOKIE)?.value, request.headers.get("accept-language"));
  const target = pathname === "/" ? `/${locale}` : `/${locale}${pathname}`;
  const response = NextResponse.redirect(new URL(`${target}${search}`, request.url), 307);
  response.headers.set("Vary", "Cookie, Accept-Language");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  // Everything except framework assets, API routes, fonts, vendored scripts (GSAP), icons and
  // machine-readable files.
  matcher: ["/((?!_next/|api/|fonts/|vendor/|icon\\.png|favicon\\.ico|sitemap\\.xml|sitemaps/|robots\\.txt|llms(?:-full)?\\.txt).*)"],
};
