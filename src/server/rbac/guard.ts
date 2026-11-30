import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { env } from "@/env";
import { db } from "@/server/db/client";
import { resolveSession, SESSION_ABSOLUTE_MS } from "@/server/auth/accounts";
import { can, loadPrincipal, type Principal } from "./principal";
import type { Permission } from "./permissions";

/**
 * Server-side enforcement for the admin (plan 9.3). Every admin page, server action and route
 * handler starts with requireUser() or authorize(). Anything the user may not see answers 404:
 * there is no "forbidden" page that would confirm the resource exists.
 */
export const SESSION_COOKIE = "hh_admin";
export const LANG_COOKIE_ADMIN = "hh_admin_lang";

export const cookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env().SITE_URL.startsWith("https://"),
  path: "/",
  // The cookie lives as long as the longest possible session (7 days); the database decides earlier expiry.
  maxAge: SESSION_ABSOLUTE_MS / 1000,
});

/** The signed-in principal for this request (memoized per request), or null. */
export const currentPrincipal = cache(async (): Promise<Principal | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await resolveSession(db(), token);
  return session ? loadPrincipal(db(), session.userId) : null;
});

/** A signed-in user; 404 otherwise. Users who must change their password are sent to do so first. */
export async function requireUser(opts: { allowPasswordChange?: boolean } = {}): Promise<Principal> {
  const p = await currentPrincipal();
  if (!p) notFound();
  if (p.mustChangePassword && !opts.allowPasswordChange) redirect("/admin/password");
  return p;
}

/** The permission (for the given clinic, when clinic-scoped) or 404. */
export async function authorize(permission: Permission, opts: { clinicId?: string | null } = {}): Promise<Principal> {
  const p = await requireUser();
  if (!can(p, permission, opts.clinicId)) notFound();
  return p;
}

/** For route handlers: the principal, or null (the handler answers 404). */
export async function authorizeRoute(permission: Permission): Promise<Principal | null> {
  const p = await currentPrincipal();
  return p && can(p, permission) ? p : null;
}

export const notFoundResponse = () => new Response("Not Found", { status: 404, headers: { "Cache-Control": "no-store" } });

export async function requestMeta() {
  const h = await headers();
  return { userAgent: h.get("user-agent") };
}
