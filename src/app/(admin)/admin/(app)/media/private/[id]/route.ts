import { db } from "@/server/db/client";
import { authorizeRoute, notFoundResponse } from "@/server/rbac/guard";
import { privateMediaObject } from "@/server/admin/content";
import { createStorage, storageFromEnv } from "@/server/media/storage";

/** A private patient photo, only for media.view_private (Phase 6d). Never cached, never public. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await authorizeRoute("media.view_private");
  if (!p) return notFoundResponse();
  const m = await privateMediaObject(db(), p, (await params).id);
  if (!m) return notFoundResponse();
  const bytes = await createStorage(storageFromEnv()).get("media-private", m.r2Key);
  if (!bytes) return notFoundResponse();
  return new Response(bytes as unknown as BodyInit, { headers: { "content-type": m.mime, "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-disposition": "inline" } });
}
