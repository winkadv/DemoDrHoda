import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { requireUser } from "@/server/rbac/guard";

/** Signed-in area: no session = 404; a pending password change goes to /admin/password first. */
export default async function AdminAppLayout({ children }: { children: ReactNode }) {
  const p = await requireUser();
  return <AdminShell principal={p}>{children}</AdminShell>;
}
