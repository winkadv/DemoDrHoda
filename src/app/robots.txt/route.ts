import { env } from "@/env";
import { robotsTxt } from "@/lib/seo/robots";

/** robots.txt (plan 4.3). The domain comes from SITE_URL at runtime. */
export const dynamic = "force-dynamic";

export function GET() {
  return new Response(robotsTxt(env().SITE_URL), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, s-maxage=3600" } });
}
