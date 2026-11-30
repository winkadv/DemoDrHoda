"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

export function NavGroup({ label, paths, defaultOpen, children }: { label: string; paths: string[]; defaultOpen: boolean; children: ReactNode }) {
  const path = usePathname();
  const active = paths.some((href) => href === "/admin" ? path === href : path === href || path.startsWith(`${href}/`));
  const [choice, setChoice] = useState({ path, open: defaultOpen || active });
  const open = choice.path === path ? choice.open : defaultOpen || active;
  const id = `nav-${paths[0]?.split("/").at(-1) || "overview"}`;
  return <section className="admin-nav-group"><h2><button type="button" className="admin-nav-toggle" aria-expanded={open} aria-controls={id} onClick={() => setChoice({ path, open: !open })}>{label}<span aria-hidden="true" className={open ? "admin-nav-chevron is-open" : "admin-nav-chevron"} /></button></h2><div id={id} hidden={!open}>{children}</div></section>;
}

export function NavLink({ href, label }: { href: string; label: string }) {
  const path = usePathname();
  const active = href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`);
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={`admin-nav-link ${active ? "is-active" : ""}`} onClick={(event) => {
      if (window.matchMedia("(max-width: 767px)").matches) event.currentTarget.closest(".admin-navigation")?.removeAttribute("open");
    }}>
      {label}
    </Link>
  );
}
