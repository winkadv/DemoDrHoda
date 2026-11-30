import "server-only";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import * as c from "./cached";

/**
 * Before answering 404, look the path up in the redirect table (old slugs, moved pages; plan 3.6).
 * Next.js answers permanent redirects with 308, which search engines treat like 301.
 */
export async function redirectOrNotFound(path: string): Promise<never> {
  const map = await c.getRedirects();
  const hit = map[path] ?? map[decodeURIComponent(path)];
  if (hit && hit.to !== path) {
    if (hit.status === 302 || hit.status === 307) redirect(hit.to);
    permanentRedirect(hit.to);
  }
  notFound();
}
