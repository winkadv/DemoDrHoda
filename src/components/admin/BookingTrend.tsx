"use client";

import { useEffect, useId, useRef, useState } from "react";
import { adminT, type AdminLocale } from "@/i18n/admin";

export function BookingTrend({ days, locale }: { days: { day: string; total: number }[]; locale: AdminLocale }) {
  const root = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const id = useId();
  const t = adminT(locale);
  useEffect(() => {
    if (!root.current) return;
    const observer = new ResizeObserver(([entry]) => { if (entry) setWidth(Math.max(240, entry.contentRect.width)); });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  const labels = days.map((d) => new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short", timeZone: "Africa/Cairo" }).format(new Date(`${d.day}T12:00:00Z`)));
  const number = (n: number) => n.toLocaleString(locale === "ar" ? "ar-EG" : "en-GB");
  const chartTitle = [t("design.bookingTrend"), t("design.lastSevenDays")].join(" · ");
  const pointLabel = (i: number, total: number) => `${labels[i]}: ${number(total)}`;
  const max = Math.max(4, Math.ceil((Math.max(0, ...days.map((d) => d.total)) + 1) / 4) * 4);
  const plot = width - 44, pitch = plot / Math.max(1, days.length), height = 140;
  return <><div className="admin-chart" ref={root}>
    <svg viewBox={`0 0 ${width} 190`} role="img" aria-labelledby={id}><title id={id}>{chartTitle}</title>
      {Array.from({ length: 5 }, (_, i) => <g key={i}><line x1="32" x2={width - 12} y1={12 + height - i / 4 * height} y2={12 + height - i / 4 * height} stroke="#e7eae4" /><text x="24" y={16 + height - i / 4 * height} textAnchor="end" fill="#626b60" fontSize="12">{number(max / 4 * i)}</text></g>)}
      {days.map((day, i) => <g key={day.day}><rect x={32 + i * pitch + pitch * .25} y={12 + height - day.total / max * height} width={pitch * .5} height={day.total / max * height} rx="2" fill="#466b43" opacity={i === days.length - 1 ? 1 : .6}><title>{pointLabel(i, day.total)}</title></rect>{(width > 440 || i % 2 === 0) && <text x={32 + i * pitch + pitch * .5} y="178" textAnchor="middle" fill="#626b60" fontSize="12">{labels[i]}</text>}</g>)}
    </svg>
  </div>{!days.some((d) => d.total) && <p className="admin-hint">{t("design.noChartData")}</p>}<details className="admin-chart-data"><summary>{t("design.chartData")}</summary><table><tbody>{days.map((day, i) => <tr key={day.day}><td>{labels[i]}</td><td>{number(day.total)}</td></tr>)}</tbody></table></details></>;
}
