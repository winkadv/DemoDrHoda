import { inArray, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { Scope } from "@/server/rbac/principal";

/** Data-level clinic filter (plan 9.3): "*" sees all, a list sees only those, an empty list sees nothing. */
export function clinicFilter(column: AnyPgColumn, scope: Scope): SQL | undefined {
  if (scope === "*") return undefined;
  if (!scope.length) return sql`false`;
  return inArray(column, scope);
}
