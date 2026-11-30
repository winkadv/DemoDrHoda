"use client";

import { useMemo, useState, type ReactNode } from "react";
import { adminT, type AdminLocale } from "@/i18n/admin";
import { ui } from "./ui";

export type TableRow = { id: string; search: string; status?: string; archived?: boolean; cells: ReactNode[]; sort?: (string | number)[] };

/** Receives only the already-authorized display model, never raw database records. */
export function DataTable({ columns, rows, locale, filters, empty, initialQuery = "", pageSize = 15 }: {
  columns: string[]; rows: TableRow[]; locale: AdminLocale;
  filters?: { value: string; label: string }[]; empty?: string; initialQuery?: string; pageSize?: number;
}) {
  const t = adminT(locale);
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ column: number; direction: number } | null>(null);
  const filtered = useMemo(() => {
    const result = rows.filter((r) => (includeArchived || status === "archived" || !r.archived) && (!status || r.status === status) && r.search.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
    if (sort) result.sort((a, b) => {
      const av = a.sort?.[sort.column] ?? "", bv = b.sort?.[sort.column] ?? "";
      return (typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv), locale, { numeric: true })) * sort.direction;
    });
    return result;
  }, [rows, query, status, sort, locale, includeArchived]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * pageSize, current * pageSize);
  return <section className="admin-table-panel">
    <div className="admin-table-toolbar">
      <label className="admin-search"><span className="sr-only">{t("app.search")}</span><input type="search" className={ui.input} placeholder={t("ux.searchRecords")} value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} /></label>
      {filters && <select className={`${ui.input} admin-filter-select`} aria-label={t("app.status")} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">{t("app.status")}: {t("app.all")}</option>{filters.map((f) => <option key={f.value} value={f.value}>{f.label} ({rows.filter((r) => r.status === f.value && (includeArchived || f.value === "archived" || !r.archived) && r.search.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).length})</option>)}</select>}
      {rows.some((r) => r.archived) && !filters?.some((f) => f.value === "archived") && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={includeArchived} onChange={(e) => { setIncludeArchived(e.target.checked); setPage(1); }} />{t("booking.showArchived")}</label>}
      <span className="admin-result-count" role="status">{t("ux.records", { n: filtered.length })}</span>
      {(query || status || includeArchived) && <button className={ui.link} onClick={() => { setQuery(""); setStatus(""); setIncludeArchived(false); setPage(1); }}>{t("ux.reset")}</button>}
    </div>
    {!visible.length ? <div className="admin-empty"><h2>{t("ux.noResults")}</h2><p>{query || status ? t("ux.tryFilters") : empty ?? t("app.empty")}</p></div> : <div className="admin-table-scroll"><table className={`${ui.table} admin-responsive-table`}>
      <thead><tr>{columns.map((column, i) => <th key={i} className={ui.th} aria-sort={sort?.column === i ? sort.direction === 1 ? "ascending" : "descending" : undefined}>{rows.some((r) => r.sort?.[i] !== undefined) ? <button className="admin-sort" onClick={() => { setSort({ column: i, direction: sort?.column === i ? -sort.direction : 1 }); setPage(1); }}>{column}<span aria-hidden="true">{sort?.column === i ? sort.direction === 1 ? "↑" : "↓" : "↕"}</span></button> : column}</th>)}</tr></thead>
      <tbody>{visible.map((r) => <tr key={r.id}>{r.cells.map((cell, i) => <td key={i} data-label={columns[i]} className={ui.td}>{cell}</td>)}</tr>)}</tbody>
    </table></div>}
    {pages > 1 && <nav className="admin-pagination" aria-label={t("ux.pagination")}><span>{t("app.page", { n: current, total: pages })}</span><div><button className={ui.btnGhost} disabled={current === 1} onClick={() => setPage(current - 1)}>{t("app.previous")}</button><button className={ui.btnGhost} disabled={current === pages} onClick={() => setPage(current + 1)}>{t("app.next")}</button></div></nav>}
  </section>;
}
