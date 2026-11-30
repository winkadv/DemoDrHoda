import { db } from "@/server/db/client";
import { authorizeRoute, notFoundResponse } from "@/server/rbac/guard";
import { piiKeys } from "@/server/request";
import { bookingsCsv } from "@/server/admin/bookings";

/** CSV of the booking requests the user may export (booking.export, audited). 404 otherwise. */
export async function GET() {
  const p = await authorizeRoute("booking.export");
  if (!p) return notFoundResponse();
  const csv = await bookingsCsv(db(), p, piiKeys());
  return new Response("\uFEFF" + csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="booking-requests.csv"`, "cache-control": "no-store" } });
}
