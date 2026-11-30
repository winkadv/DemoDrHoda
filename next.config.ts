import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  // Classic ISR (plan v0.4): pages render on first request and are cached; data is cached with
  // unstable_cache tags and refreshed by revalidateTag. No database access during `next build`.
  poweredByHeader: false,
  trailingSlash: false,
  reactStrictMode: true,
  // Production builds type-check app code only; tests are type-checked by `npm run typecheck`.
  typescript: { tsconfigPath: "tsconfig.build.json" },
  // Admin image uploads go through a Server Action (Phase 6c); the data layer caps files at 15 MB.
  experimental: { serverActions: { bodySizeLimit: "16mb" }, agentUpgrade: "security" },
  // Browsers request /favicon.ico on non-HTML responses; serve the app icon (zero-404 gate rule).
  // Security headers for every response (plan 10.2, Phase 7). The Content-Security-Policy is set
  // per request in src/proxy.ts, because it depends on runtime settings and a per-request nonce.
  async headers() {
    // Long-lived static files (Phase 8, plan 8.8 rule 2): vendored scripts live under a versioned
    // path; the font subsets keep their names, so a changed font must get a new file name.
    const yearImmutable = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];
    return [{ source: "/vendor/:path*", headers: yearImmutable }, { source: "/fonts/:path*", headers: yearImmutable }, {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
        // SAMEORIGIN (not DENY): the admin dashboard embeds live previews of its own pages in
        // iframes; foreign origins are still barred by CSP frame-ancestors (src/lib/security/csp.ts).
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        // Browsers apply HSTS only over https; the site is https-only behind Cloudflare.
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
      ],
    }];
  },
  async rewrites() {
    return [{ source: "/favicon.ico", destination: "/icon.png" }];
  },
};

export default config;
