import { describe, expect, it } from "vitest";
import { bookingRequestSchema, normalizePhone, phoneLeadSchema } from "./booking";

const valid = {
  clinic: "tanta", technique: "shot", date: "2026-10-18", age: "34", conditions: ["none"], consent: true,
  name: "Mona Ali", phone: "010 1234 5678", locale: "ar", source: "overlay",
} as const;

const issueMessages = (input: object) => {
  const r = bookingRequestSchema.safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe("normalizePhone", () => {
  it("returns E.164 or null (full coverage in phone.test.ts)", () => {
    expect(normalizePhone("0120 123 4567")).toBe("+201201234567");
    expect(normalizePhone("123")).toBeNull();
  });
});

describe("bookingRequestSchema", () => {
  it("accepts a valid request and normalizes it", () => {
    const r = bookingRequestSchema.parse(valid);
    expect(r).toMatchObject({ age: 34, phone: "+201012345678", name: "Mona Ali", website: "" });
  });
  it("normalizes Arabic-Indic age digits", () => {
    expect(bookingRequestSchema.parse({ ...valid, age: "٤٥" }).age).toBe(45);
  });
  it("rejects out-of-range ages, short names, bad phones, missing consent", () => {
    expect(issueMessages({ ...valid, age: "15" })).toContain("age");
    expect(issueMessages({ ...valid, age: "91" })).toContain("age");
    expect(issueMessages({ ...valid, name: " Mo " })).toContain("name");
    expect(issueMessages({ ...valid, phone: "0120" })).toContain("phoneShort");
    expect(issueMessages({ ...valid, phone: "+20120123456789" })).toContain("phoneLong");
    expect(issueMessages({ ...valid, consent: false })).toContain("consent");
  });
  it("rejects 'none' combined with another condition", () => {
    expect(issueMessages({ ...valid, conditions: ["none", "heart"] })).toContain("conds");
  });
  it("rejects a filled honeypot and unknown fields", () => {
    expect(bookingRequestSchema.safeParse({ ...valid, website: "spam" }).success).toBe(false);
    expect(bookingRequestSchema.safeParse({ ...valid, time: "14:00" }).success).toBe(false); // date only
  });
});

describe("phoneLeadSchema (v0.6 leave your number)", () => {
  const lead = (phone: string, extra: Record<string, unknown> = {}) => phoneLeadSchema.safeParse({ phone, locale: "ar", ...extra });

  it("accepts every common Egyptian format and stores E.164", () => {
    for (const v of ["01201234567", "0120 123 4567", "+20 120 123 4567", "00201201234567", "201201234567", "1201234567", "(0120) 123-4567", "٠١٢٠١٢٣٤٥٦٧", "۰۱۲۰۱۲۳۴۵۶۷", "+20 0120 123 4567"]) {
      const r = lead(v);
      expect(r.success && r.data.phone, v).toBe("+201201234567");
    }
  });

  it("only blocks numbers that are too short or too long, with the friendly message keys", () => {
    expect(lead("0120 123").error?.issues[0]?.message).toBe("phoneShort");
    expect(lead("").error?.issues[0]?.message).toBe("phoneShort");
    expect(lead("0120 123 4567 89").error?.issues[0]?.message).toBe("phoneLong");
  });

  it("keeps the page path only when it is a site path", () => {
    expect(lead("01001112222", { pagePath: "/en/journal" }).success).toBe(true);
    expect(lead("01001112222", { pagePath: "https://evil.example/" }).success).toBe(false);
  });

  it("rejects a filled honeypot, unknown fields and other languages", () => {
    expect(lead("01001112222", { website: "x" }).success).toBe(false);
    expect(lead("01001112222", { email: "a@b.c" }).success).toBe(false);
    expect(phoneLeadSchema.safeParse({ phone: "01001112222", locale: "fr" }).success).toBe(false);
  });
});
