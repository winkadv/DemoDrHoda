/** Liveness: the process is up (Docker HEALTHCHECK, plan 8.4). */
export function GET() {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
