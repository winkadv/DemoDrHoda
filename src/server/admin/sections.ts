import { and, asc, eq, isNull } from "drizzle-orm";
import * as s from "@/server/db/schema";
import type { Db } from "@/server/queries";
import { can, type Principal } from "@/server/rbac/principal";
import { audit } from "@/server/auth/accounts";
import type { Change } from "@/server/revalidate/graph";

/**
 * Homepage section texts (Phase 6d). The editor changes VALUES only: the structure of each
 * section's content (keys, list lengths, value types) is fixed by the reference design, so an edit
 * can never break the homepage layout. Every save keeps a revision.
 */
export type Leaf =
  | { kind: "localized"; path: string; ar: string; en: string }
  | { kind: "text"; path: string; value: string }
  | { kind: "media"; path: string; value: string }
  | { kind: "number"; path: string; value: number }
  | { kind: "flag"; path: string; value: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isLocalized = (v: unknown): v is { ar: string; en: string } =>
  !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 2 && typeof (v as Record<string, unknown>).ar === "string" && typeof (v as Record<string, unknown>).en === "string";

/** Every editable value of a section, in document order. */
export function leaves(content: unknown, base = ""): Leaf[] {
  if (isLocalized(content)) return [{ kind: "localized", path: base, ar: content.ar, en: content.en }];
  if (Array.isArray(content)) return content.flatMap((v, i) => leaves(v, base ? `${base}.${i}` : String(i)));
  if (content && typeof content === "object") return Object.entries(content as Record<string, unknown>).flatMap(([k, v]) => leaves(v, base ? `${base}.${k}` : k));
  if (typeof content === "string") return [{ kind: /Id$/.test(base.split(".").pop() ?? "") && UUID.test(content) ? "media" : "text", path: base, value: content }];
  if (typeof content === "number") return [{ kind: "number", path: base, value: content }];
  if (typeof content === "boolean") return [{ kind: "flag", path: base, value: content }];
  return [];
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/**
 * Applies edits ({ "lines.0.ar": "..." }) to a copy of the content. Paths that do not exist and
 * values of another type are ignored; required texts cannot be emptied.
 */
export function applyEdits(content: unknown, edits: Record<string, string>): { ok: true; content: unknown } | { ok: false; error: string } {
  const next = clone(content);
  for (const leaf of leaves(content)) {
    const set = (path: string, value: unknown) => {
      const parts = path.split(".");
      let node = next as Record<string, unknown>;
      for (const p of parts.slice(0, -1)) node = node[p] as Record<string, unknown>;
      node[parts.at(-1)!] = value;
    };
    if (leaf.kind === "localized") {
      for (const l of ["ar", "en"] as const) {
        const key = `${leaf.path}.${l}`;
        if (!(key in edits)) continue;
        const v = edits[key]!.replace(/\r\n/g, "\n").trim().slice(0, 4000);
        if (!v && leaf[l]) return { ok: false, error: "required" };
        set(key, v);
      }
    } else if (leaf.path in edits) {
      const raw = edits[leaf.path]!;
      if (leaf.kind === "number") {
        const n = Number(raw);
        if (!Number.isFinite(n)) return { ok: false, error: "required" };
        set(leaf.path, n);
      } else if (leaf.kind === "flag") set(leaf.path, raw === "on" || raw === "true");
      else if (leaf.kind === "media") {
        if (!UUID.test(raw)) return { ok: false, error: "required" };
        set(leaf.path, raw);
      } else {
        const v = raw.replace(/\r\n/g, "\n").trim().slice(0, 4000);
        if (!v && leaf.value) return { ok: false, error: "required" };
        set(leaf.path, v);
      }
    }
  }
  return { ok: true, content: next };
}

export async function listHomeSections(db: Db) {
  const [home] = await db.select().from(s.page).where(eq(s.page.key, "home"));
  if (!home) return [];
  return db.select().from(s.pageSection).where(and(eq(s.pageSection.pageId, home.id), isNull(s.pageSection.archivedAt))).orderBy(asc(s.pageSection.sort));
}

export type Saved = { ok: true; change: Change } | { ok: false; error: string };

export async function saveSection(db: Db, p: Principal, sectionId: string, edits: Record<string, string>): Promise<Saved> {
  if (!can(p, "page.edit")) return { ok: false, error: "notFound" };
  const [row] = await db.select().from(s.pageSection).where(eq(s.pageSection.id, sectionId));
  if (!row) return { ok: false, error: "notFound" };
  const res = applyEdits(row.content, edits);
  if (!res.ok) return res;
  // Media references must point to existing public images.
  for (const leaf of leaves(res.content).filter((x) => x.kind === "media")) {
    const [m] = await db.select({ id: s.media.id }).from(s.media).where(and(eq(s.media.id, (leaf as { value: string }).value), isNull(s.media.archivedAt), eq(s.media.bucket, "public")));
    if (!m) return { ok: false, error: "required" };
  }
  await db.update(s.pageSection).set({ content: res.content }).where(eq(s.pageSection.id, sectionId));
  await db.insert(s.revision).values({ entityType: "page_section", entityId: sectionId, snapshot: res.content, authorId: p.userId });
  await audit(db, { actorId: p.userId, action: "section.updated", entityType: "page_section", entityId: sectionId, diff: { type: row.type } });
  return { ok: true, change: { type: "section", pageKey: "home" } };
}
