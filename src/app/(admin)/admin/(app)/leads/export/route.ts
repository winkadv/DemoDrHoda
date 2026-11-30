import { db } from "@/server/db/client";
import { authorizeRoute, notFoundResponse } from "@/server/rbac/guard";
import { piiKeys } from "@/server/request";
import { leadsCsv } from "@/server/admin/leads";

/** CSV of the phone leads the user may export (lead.export, audited). 404 otherwise. */
export async function GET() {
  const p = await authorizeRoute("lead.export");
  if (!p) return notFoundResponse();
  const csv = await leadsCsv(db(), p, piiKeys());
  return new Response("\uFEFF" + csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="phone-leads.csv"`, "cache-control": "no-store" } });
}
