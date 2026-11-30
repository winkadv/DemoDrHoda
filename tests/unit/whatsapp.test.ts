import { describe, expect, it } from "vitest";
import { DEFAULT_WA_TEMPLATES, fillTemplate, readTemplates, staffWhatsAppUrl } from "@/lib/whatsapp";

describe("staff WhatsApp links (v0.6 decision 2)", () => {
  it("uses the E.164 number as digits and URL-encodes Arabic text and line breaks", () => {
    const url = staffWhatsAppUrl("+201201234567", "أهلًا منى،\nموعدك يوم الأحد")!;
    expect(url.startsWith("https://wa.me/201201234567?text=")).toBe(true);
    expect(url).toContain("%0A");
    expect(url).not.toMatch(/[؀-ۿ\s]/);
    expect(decodeURIComponent(url.split("?text=")[1]!)).toBe("أهلًا منى،\nموعدك يوم الأحد");
  });
  it("refuses impossible numbers", () => {
    expect(staffWhatsAppUrl("", "x")).toBeNull();
    expect(staffWhatsAppUrl("+20", "x")).toBeNull();
  });
  it("fills placeholders and keeps unknown ones visible", () => {
    expect(fillTemplate("{name} {ref} {oops}", { name: "Mona", ref: "HH-TA-1" })).toBe("Mona HH-TA-1 {oops}");
  });
  it("falls back to the default templates for missing or empty values", () => {
    expect(readTemplates(undefined)).toEqual(DEFAULT_WA_TEMPLATES);
    expect(readTemplates({ booking: { ar: " ", en: "Hi {name}" } }).booking).toEqual({ ar: DEFAULT_WA_TEMPLATES.booking.ar, en: "Hi {name}" });
  });
  it("default templates carry the booking details and never an em dash", () => {
    for (const l of ["ar", "en"] as const) {
      for (const k of ["{name}", "{ref}", "{date}", "{clinic}", "{technique}"]) expect(DEFAULT_WA_TEMPLATES.booking[l]).toContain(k);
      expect(DEFAULT_WA_TEMPLATES.booking[l] + DEFAULT_WA_TEMPLATES.lead[l]).not.toContain("—");
    }
  });
});
