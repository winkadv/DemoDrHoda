"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { piiKeys } from "@/server/request";
import { addBookingNote, setBookingArchived, setBookingStatus } from "@/server/admin/bookings";
import { addLeadNote, setLeadArchived, setLeadStatus } from "@/server/admin/leads";
import { saveContactSettings, saveTemplates } from "@/server/admin/settings";
import { addClosure, archiveClosure, saveClinicContacts, saveClinicDetails, saveClinicHours } from "@/server/admin/clinics";
import { applyChange } from "@/server/revalidate/apply";
import type { FormState } from "./session";

/** Bookings, phone leads, contacts and clinics (Phase 6b). Each action authorizes first; the data layer re-checks the clinic. */
const str = (form: FormData, k: string) => String(form.get(k) ?? "");
const done = (path: string, res: { ok: boolean; error?: string }): FormState => {
  if (!res.ok) return { error: res.error };
  revalidatePath(path);
  if (path.startsWith("/admin/bookings/") || path.startsWith("/admin/leads/")) {
    revalidatePath(path.startsWith("/admin/bookings/") ? "/admin/bookings" : "/admin/leads");
    revalidatePath("/admin");
  }
  return { ok: true };
};

export async function bookingStatusAction(_prev: FormState, form: FormData): Promise<FormState> {
  const p = await authorize("booking.edit");
  const id = str(form, "id");
  return done(`/admin/bookings/${id}`, await setBookingStatus(db(), p, id, str(form, "status"), str(form, "note"), piiKeys()));
}

export async function bookingNoteAction(_prev: FormState, form: FormData): Promise<FormState> {
  const p = await authorize("booking.add_note");
  const id = str(form, "id");
  return done(`/admin/bookings/${id}`, await addBookingNote(db(), p, id, str(form, "body"), piiKeys()));
}

export async function bookingArchiveAction(_prev: FormState, form: FormData): Promise<FormState> {
  const p = await authorize("booking.delete");
  const id = str(form, "id");
  return done(`/admin/bookings/${id}`, await setBookingArchived(db(), p, id, str(form, "archived") === "1"));
}

export async function leadStatusAction(_prev: FormState, form: FormData): Promise<FormState> {
  const p = await authorize("lead.edit");
  const id = str(form, "id");
  return done(`/admin/leads/${id}`, await setLeadStatus(db(), p, id, str(form, "status"), str(form, "note"), piiKeys()));
}

export async function leadNoteAction(_prev: FormState, form: FormData): Promise<FormState> {
  const p = await authorize("lead.add_note");
  const id = str(form, "id");
  return done(`/admin/leads/${id}`, await addLeadNote(db(), p, id, str(form, "body"), piiKeys()));
}

export async function leadArchiveAction(_prev: FormState, form: FormData): Promise<FormState> {
  const p = await authorize("lead.delete");
  const id = str(form, "id");
  return done(`/admin/leads/${id}`, await setLeadArchived(db(), p, id, str(form, "archived") === "1"));
}

export async function contactsAction(_prev: FormState, form: FormData): Promise<FormState> {
  const p = await authorize("settings.edit");
  const names = form.getAll("socialName").map(String);
  const urls = form.getAll("socialUrl").map(String);
  const res = await saveContactSettings(db(), p, { phone: str(form, "phone"), whatsapp: str(form, "whatsapp"), morePhones: str(form, "morePhones"), socials: names.map((name, i) => ({ name, url: urls[i] ?? "" })) });
  if (!res.ok) return { error: Object.values(res.errors)[0] ?? "notFound" };
  applyChange({ type: "settings" });
  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function templatesAction(_prev: FormState, form: FormData): Promise<FormState> {
  const p = await authorize("settings.edit");
  const res = await saveTemplates(db(), p, { booking: { ar: str(form, "bookingAr"), en: str(form, "bookingEn") }, lead: { ar: str(form, "leadAr"), en: str(form, "leadEn") } });
  return done("/admin/settings", res);
}

type ClinicRes = { ok: true; key: string; slugs: { ar: string; en: string } } | { ok: false; error: string };
const clinicDone = (id: string, res: ClinicRes): FormState => {
  if (!res.ok) return { error: res.error };
  applyChange({ type: "clinic", key: res.key, slugs: res.slugs });
  revalidatePath(`/admin/clinics/${id}`);
  return { ok: true };
};

export async function clinicContactsAction(_prev: FormState, form: FormData): Promise<FormState> {
  const p = await authorize("clinic.edit_contacts");
  const id = str(form, "id");
  return clinicDone(id, await saveClinicContacts(db(), p, id, { phone: str(form, "phone"), whatsapp: str(form, "whatsapp"), mapUrl: str(form, "mapUrl"), gbpUrl: str(form, "gbpUrl"), lat: str(form, "lat"), lng: str(form, "lng") }));
}

export async function clinicDetailsAction(_prev: FormState, form: FormData): Promise<FormState> {
  const p = await authorize("clinic.edit");
  const id = str(form, "id");
  const side = (l: "ar" | "en") => Object.fromEntries(["name", "shortName", "subLabel", "description", "address", "daysLabel", "hoursLabel"].map((k) => [k, str(form, `${l}.${k}`)]));
  return clinicDone(id, await saveClinicDetails(db(), p, id, { ar: side("ar"), en: side("en") }));
}

export async function clinicHoursAction(_prev: FormState, form: FormData): Promise<FormState> {
  const p = await authorize("clinic.edit_hours");
  const id = str(form, "id");
  const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => form.get(`day:${d}`) === "on").map((d) => ({ weekday: d, opens: str(form, `opens:${d}`), closes: str(form, `closes:${d}`) }));
  return clinicDone(id, await saveClinicHours(db(), p, id, days));
}

export async function closureAddAction(_prev: FormState, form: FormData): Promise<FormState> {
  const p = await authorize("clinic.edit_hours");
  const id = str(form, "id");
  return clinicDone(id, await addClosure(db(), p, id, { date: str(form, "date"), reasonAr: str(form, "reasonAr"), reasonEn: str(form, "reasonEn") }));
}

export async function closureArchiveAction(_prev: FormState, form: FormData): Promise<FormState> {
  const p = await authorize("clinic.edit_hours");
  return clinicDone(str(form, "clinicId"), await archiveClosure(db(), p, str(form, "closureId")));
}
