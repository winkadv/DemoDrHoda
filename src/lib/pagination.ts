/** Public list pagination (plan 8.10): offset, numbered pages in the path, 12 per page. */
export const PAGE_SIZE = 12;

export type PageParse = { kind: "ok"; page: number } | { kind: "redirect-first" } | { kind: "not-found" };

/** "/page/1" redirects to the base URL; non-numeric, zero or negative pages are not found. */
export function parsePageParam(raw: string | undefined): PageParse {
  if (raw === undefined) return { kind: "ok", page: 1 };
  if (!/^\d+$/.test(raw)) return { kind: "not-found" };
  const n = Number(raw);
  if (n < 1) return { kind: "not-found" };
  if (n === 1) return { kind: "redirect-first" };
  return { kind: "ok", page: n };
}

export function pageCount(total: number, size = PAGE_SIZE) {
  return Math.max(1, Math.ceil(total / size));
}

export function offsetFor(page: number, size = PAGE_SIZE) {
  return (page - 1) * size;
}
