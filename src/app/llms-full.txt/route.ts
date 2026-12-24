import { llmsTxt } from "@/server/content/llms";

/** /llms-full.txt (plan 4.3): a plain Markdown guide for AI answer engines, built from published content. */
export const dynamic = "force-dynamic";

export async function GET() {
  return new Response(await llmsTxt(true), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400", "x-robots-tag": "noindex" },
  });
}
