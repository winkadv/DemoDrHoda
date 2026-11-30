import { describe, expect, it } from "vitest";
import { contactsInputSchema, liveSocials, readContacts, readSocials, telLink, waLink } from "./settings";

describe("contacts from settings (v0.5 decision 3)", () => {
  it("empty, missing or malformed values read as null (the element is hidden)", () => {
    expect(readContacts({})).toEqual({ phoneE164: null, whatsappE164: null });
    expect(readContacts({ contacts: { phoneE164: null, whatsappE164: null } })).toEqual({ phoneE164: null, whatsappE164: null });
    expect(readContacts({ contacts: { phoneE164: "20XXXXXXXXXX", whatsappE164: "+201001112222" } })).toEqual({ phoneE164: null, whatsappE164: "+201001112222" });
    expect(readContacts({ contacts: "broken" })).toEqual({ phoneE164: null, whatsappE164: null });
  });

  it("links exist only with a valid number; never a placeholder or a bare wa.me", () => {
    expect(waLink(null)).toBeNull();
    expect(waLink("")).toBeNull();
    expect(waLink("20XXXXXXXXXX")).toBeNull();
    expect(waLink("+201001112222")).toBe("https://wa.me/201001112222");
    expect(waLink("+201001112222", "Ref HH-TA-1 · 15 Oct")).toBe("https://wa.me/201001112222?text=Ref%20HH-TA-1%20%C2%B7%2015%20Oct");
    expect(telLink(undefined)).toBeNull();
    expect(telLink("+20221234567")).toBe("tel:+20221234567");
  });

  it("socials: only https URLs are shown; names without a URL stay for the editor", () => {
    const settings = { socials: [{ name: "Instagram", url: "https://instagram.com/x" }, { name: "Facebook", url: null }, { name: "TikTok", url: "javascript:alert(1)" }, { url: "https://x.y" }] };
    expect(readSocials(settings)).toEqual([{ name: "Instagram", url: "https://instagram.com/x" }, { name: "Facebook", url: null }, { name: "TikTok", url: null }]);
    expect(liveSocials(settings)).toEqual([{ name: "Instagram", url: "https://instagram.com/x" }]);
    expect(liveSocials({})).toEqual([]);
  });
});

describe("contacts editor input", () => {
  const parse = (phone: string, whatsapp = "", socials: { name: string; url: string }[] = []) => contactsInputSchema.safeParse({ phone, whatsapp, socials });

  it("normalizes Egyptian numbers in any common format to E.164", () => {
    for (const v of ["0120 123 4567", "+20 120 123 4567", "00201201234567", "٠١٢٠١٢٣٤٥٦٧", "(0120) 123-4567"]) {
      const r = parse(v);
      expect(r.success && r.data.phone).toBe("+201201234567");
    }
    // Landlines for the clinic "Call" number: Cairo 02 and two-digit area codes.
    for (const [v, e] of [["02 2345 6789", "+20223456789"], ["+20 2 2345 6789", "+20223456789"], ["040 333 4444", "+20403334444"]] as const) {
      const r = parse(v);
      expect(r.success && r.data.phone).toBe(e);
    }
  });

  it("accepts international numbers written with +, empty clears the value", () => {
    const r = parse("+44 20 7946 0958", "");
    expect(r.success && r.data).toEqual({ phone: "+442079460958", whatsapp: null, socials: [] });
  });

  it("rejects impossible numbers and non-https social links with message keys", () => {
    const r = parse("0120", "0120 123 4567 999", [{ name: "Instagram", url: "http://instagram.com/x" }]);
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => [i.path.join("."), i.message])).toEqual([["phone", "phoneShort"], ["whatsapp", "phoneLong"], ["socials.0.url", "socialUrl"]]);
  });
});
