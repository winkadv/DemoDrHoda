import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { dirOf, isLocale } from "@/lib/i18n/locales";
import "@/styles/site.css";

/**
 * Classic ISR (plan v0.4): no paths at build time; each page renders on its first request and is
 * cached, then refreshed by revalidateTag. Keeps `next build` free of database access.
 */
export function generateStaticParams() {
  return [];
}

export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <html lang={locale} dir={dirOf(locale)} suppressHydrationWarning>
      <head>
        {/* The subset the page text needs first (Phase 8): Arabic glyphs on /ar, Latin on /en. */}
        <link rel="preload" href={`/fonts/NorsalGX-${locale === "ar" ? "arabic" : "latin"}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
