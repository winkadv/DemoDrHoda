import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { applyChange } from "@/server/revalidate/apply";
import type { Change } from "@/server/revalidate/graph";

/** Constant-time comparison (Phase 7): hashes first so lengths never leak. */
const sameSecret = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

/**
 * On-demand ISR (plan 8.9): invalidates the cache tags for a content change, then purges the same
 * pages from Cloudflare (Phase 8, after the response). Protected by REVALIDATE_SECRET. Used by the
 * publish cron and local QA scripts; admin saves call applyChange directly.
 */
const body = z.object({ change: z.record(z.string(), z.unknown()) }).strict();

export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || !sameSecret(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_body" }, { status: 400 });
  const { tags, paths } = applyChange(parsed.data.change as unknown as Change);
  return Response.json({ revalidated: tags, purge: paths }, { headers: { "Cache-Control": "no-store" } });
}
