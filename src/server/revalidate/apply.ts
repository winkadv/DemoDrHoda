import "server-only";
import { after } from "next/server";
import { revalidateTag } from "next/cache";
import { purgeCloudflare } from "@/server/cdn/purge";
import { invalidationFor, type Change } from "./graph";

/**
 * After an admin save: refresh the cached public pages that show the changed data (plan 8.9), then
 * purge the same pages from Cloudflare (plan 8.8, Phase 8). The origin tags expire first, so the
 * edge refetches fresh pages; the purge runs after the response is sent and never fails the save.
 */
export function applyChange(change: Change) {
  const inv = invalidationFor(change);
  for (const tag of inv.tags) revalidateTag(tag, { expire: 0 });
  if (inv.paths.length) after(() => purgeCloudflare(inv.paths));
  return inv;
}
