"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";
import { btn, h2, link, wrap } from "@/components/c1/styles";

/**
 * Localized error page (plan Phase 4). It must work when the database is unreachable, so its few
 * words live here instead of in ui_string (the only copy in code, listed in D-21).
 */
const TEXT = {
  ar: { title: "حصلت مشكلة مؤقتة", text: "عذرًا، مقدرناش نعرض الصفحة دي دلوقتي. جرّب تاني بعد لحظات.", retry: "حاول تاني", home: "الصفحة الرئيسية" },
  en: { title: "Something went wrong", text: "Sorry, we could not show this page right now. Please try again in a moment.", retry: "Try again", home: "Homepage" },
};

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { locale } = useParams<{ locale?: string }>();
  const l = locale === "en" ? "en" : "ar";
  const t = TEXT[l];
  useEffect(() => { console.warn("[page error]", error.digest ?? ""); }, [error]);
  return (
    <main className="concept c1 is-active block min-h-[100dvh] bg-sand text-teal-ink vars-c1" id="c1">
      <section className="c1-intro pt-[calc(76px_+_clamp(60px,10vh,120px))] pb-section">
        <div className={wrap}>
          <h1 className={h2}><span className={l}>{t.title}</span></h1>
          <p className="mt-[32px] text-[clamp(20px,1.7vw,24px)] leading-[1.55] font-[300] max-w-[40ch]"><span className={l}>{t.text}</span></p>
          <p className="mt-[40px] flex flex-wrap gap-[24px] items-center">
            <button className={btn.base} onClick={reset}><span className={l}>{t.retry}</span></button>
            <a className={link.base} href={`/${l}`}><span className={l}>{t.home}</span></a>
          </p>
        </div>
      </section>
    </main>
  );
}
