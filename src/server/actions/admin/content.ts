"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { storageFromEnv } from "@/server/media/storage";
import {
  addResult, setResult, saveArticle, saveFaq, saveMediaAlt, savePageTexts, saveTestimonial, saveUiString, setArticleArchived, setArticlePublished, setFaqArchived, setFaqPublished,
  setMediaArchived, setTestimonialArchived, setTestimonialPublished, uploadMedia, type Saved,
} from "@/server/admin/content";
import { applyChange } from "@/server/revalidate/apply";
import type { FormState } from "./session";

/** Website content (Phase 6c). Each action authorizes first; the data layer re-checks; saves refresh the public pages. */
const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const flag = (f: FormData, k: string) => f.get(k) === "on";

function finish(res: Saved, path: string, newPath?: (id: string) => string): FormState {
  if (!res.ok) return { error: res.error };
  applyChange(res.change);
  revalidatePath(path);
  if (newPath) redirect(newPath(res.id));
  return { ok: true };
}

export async function testimonialSaveAction(_prev: FormState, f: FormData): Promise<FormState> {
  const id = str(f, "id") || null;
  const p = await authorize(id ? "testimonial.edit" : "testimonial.create");
  const res = await saveTestimonial(db(), p, id, { quote: { ar: str(f, "quoteAr"), en: str(f, "quoteEn") }, name: { ar: str(f, "nameAr"), en: str(f, "nameEn") }, techniqueId: str(f, "techniqueId") || null, showOnHome: flag(f, "showOnHome"), sort: Number(str(f, "sort")) || 0, isSample: flag(f, "isSample"), beforeMediaId: str(f, "beforeMediaId") || null, afterMediaId: str(f, "afterMediaId") || null, photoConsentDate: str(f, "photoConsentDate") });
  return finish(res, "/admin/testimonials", id ? undefined : (x) => `/admin/testimonials/${x}`);
}

export async function testimonialPublishAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("testimonial.publish");
  return finish(await setTestimonialPublished(db(), p, str(f, "id"), str(f, "publish") === "1", str(f, "consentDate")), `/admin/testimonials/${str(f, "id")}`);
}

export async function testimonialArchiveAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("testimonial.delete");
  return finish(await setTestimonialArchived(db(), p, str(f, "id"), str(f, "archived") === "1"), `/admin/testimonials/${str(f, "id")}`);
}

/** Several before/after images at once. Those added before a failing file stay, and are listed below the form. */
export async function resultAddAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("result.create");
  const files = f.getAll("files").filter((x): x is File => x instanceof File && x.size > 0);
  if (!files.length) return { error: "badType" };
  const store = storageFromEnv();
  let state: FormState = { ok: true };
  for (const file of files) {
    const res = await addResult(db(), p, { bytes: new Uint8Array(await file.arrayBuffer()), consentDate: str(f, "consentDate") }, store);
    if (res.ok) applyChange(res.change);
    else state = { error: res.error };
  }
  revalidatePath("/admin/results");
  return state;
}

export async function resultSetAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("result.view");
  return finish(await setResult(db(), p, str(f, "id"), str(f, "to") as Parameters<typeof setResult>[3]), "/admin/results");
}

const articleSide = (f: FormData, l: "ar" | "en") => ({ title: str(f, `${l}.title`), slug: str(f, `${l}.slug`), excerpt: str(f, `${l}.excerpt`), body: str(f, `${l}.body`), metaTitle: str(f, `${l}.metaTitle`), metaDescription: str(f, `${l}.metaDescription`) });

export async function articleSaveAction(_prev: FormState, f: FormData): Promise<FormState> {
  const id = str(f, "id") || null;
  // Authors may hold only article.edit_own; the data layer decides per article.
  const p = await authorize(id ? "article.view" : "article.create");
  const res = await saveArticle(db(), p, id, { categoryId: str(f, "categoryId"), featured: flag(f, "featured"), isSample: flag(f, "isSample"), coverMediaId: str(f, "coverMediaId") || null, ar: articleSide(f, "ar"), en: articleSide(f, "en") });
  return finish(res, "/admin/articles", id ? undefined : (x) => `/admin/articles/${x}`);
}

export async function articlePublishAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("article.publish");
  return finish(await setArticlePublished(db(), p, str(f, "id"), str(f, "publish") === "1"), `/admin/articles/${str(f, "id")}`);
}

export async function articleArchiveAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("article.delete");
  return finish(await setArticleArchived(db(), p, str(f, "id"), str(f, "archived") === "1"), `/admin/articles/${str(f, "id")}`);
}

export async function faqSaveAction(_prev: FormState, f: FormData): Promise<FormState> {
  const id = str(f, "id") || null;
  const p = await authorize(id ? "faq.edit" : "faq.create");
  const side = (l: "ar" | "en") => ({ question: str(f, `${l}.question`), answer: str(f, `${l}.answer`), slug: str(f, `${l}.slug`) });
  const res = await saveFaq(db(), p, id, { showOnHome: flag(f, "showOnHome"), sort: Number(str(f, "sort")) || 0, ar: side("ar"), en: side("en") });
  return finish(res, "/admin/faqs", id ? undefined : (x) => `/admin/faqs/${x}`);
}

export async function faqPublishAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("faq.publish");
  return finish(await setFaqPublished(db(), p, str(f, "id"), str(f, "publish") === "1"), `/admin/faqs/${str(f, "id")}`);
}

export async function faqArchiveAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("faq.delete");
  return finish(await setFaqArchived(db(), p, str(f, "id"), str(f, "archived") === "1"), `/admin/faqs/${str(f, "id")}`);
}

export async function uiStringAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("ui_strings.edit");
  return finish(await saveUiString(db(), p, str(f, "key"), { ar: str(f, "ar"), en: str(f, "en") }), "/admin/ui-strings");
}

export async function pageTextsAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("page.edit");
  const side = (l: "ar" | "en") => ({ title: str(f, `${l}.title`), metaTitle: str(f, `${l}.metaTitle`), metaDescription: str(f, `${l}.metaDescription`), body: str(f, `${l}.body`) });
  return finish(await savePageTexts(db(), p, str(f, "key"), { ar: side("ar"), en: side("en"), noindex: flag(f, "noindex") }), `/admin/pages/${str(f, "key")}`);
}

export async function mediaUploadAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("media.create");
  const file = f.get("file");
  if (!(file instanceof File)) return { error: "badType" };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const res = await uploadMedia(db(), p, { bytes, altAr: str(f, "altAr"), altEn: str(f, "altEn"), patientPhoto: flag(f, "patientPhoto"), consentDate: str(f, "consentDate") }, storageFromEnv());
  return finish(res, "/admin/media");
}

export async function mediaAltAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("media.edit");
  return finish(await saveMediaAlt(db(), p, str(f, "id"), { ar: str(f, "altAr"), en: str(f, "altEn") }), "/admin/media");
}

export async function mediaArchiveAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("media.delete");
  return finish(await setMediaArchived(db(), p, str(f, "id"), str(f, "archived") === "1"), "/admin/media");
}
