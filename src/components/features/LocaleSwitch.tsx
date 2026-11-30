"use client";

import type { ReactNode } from "react";
import { useParams } from "next/navigation";

/**
 * Picks the subtree for the current URL language. Used by the 404 page, which receives no params
 * and must stay static (reading request headers there would make every ISR page dynamic).
 */
export function LocaleSwitch({ ar, en }: { ar: ReactNode; en: ReactNode }) {
  const { locale } = useParams<{ locale?: string }>();
  return <>{locale === "en" ? en : ar}</>;
}
