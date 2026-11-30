import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import "@/styles/admin.css";
import "@/styles/admin-concept-a.css";
import "@/styles/admin-content-editor.css";
import { currentPrincipal, LANG_COOKIE_ADMIN } from "@/server/rbac/guard";
import { adminT } from "@/i18n/admin";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const p = await currentPrincipal();
  const lang = p?.adminLocale ?? ((await cookies()).get(LANG_COOKIE_ADMIN)?.value === "en" ? "en" : "ar");
  return { title: adminT(lang)("app.title"), robots: { index: false, follow: false } };
}

/** Admin root layout (v0.8): own document, own stylesheet, language from the user's preference. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const p = await currentPrincipal();
  const lang = p?.adminLocale ?? ((await cookies()).get(LANG_COOKIE_ADMIN)?.value === "en" ? "en" : "ar");
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <body className="font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
