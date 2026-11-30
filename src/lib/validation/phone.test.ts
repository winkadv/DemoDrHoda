import { describe, expect, it } from "vitest";
import { parseEgyptPhone } from "./phone";

/** Plan v0.4 decision 1: every common way an Egyptian client types a mobile number. */
const ACCEPTED: [string, string][] = [
  ["01201234567", "+201201234567"],
  ["1201234567", "+201201234567"],
  ["201201234567", "+201201234567"],
  ["+201201234567", "+201201234567"],
  ["+20 120 123 4567", "+201201234567"],
  ["00201201234567", "+201201234567"],
  ["0020 120 123 4567", "+201201234567"],
  ["+20 0120 123 4567", "+201201234567"],
  ["2001201234567", "+201201234567"],
  ["0120 123 4567", "+201201234567"],
  ["0120-123-4567", "+201201234567"],
  ["(0120) 123 4567", "+201201234567"],
  ["+20 (120) 123-4567", "+201201234567"],
  ["0120.123.4567", "+201201234567"],
  ["  01201234567  ", "+201201234567"],
  ["٠١٢٠١٢٣٤٥٦٧", "+201201234567"],
  ["+٢٠ ١٢٠ ١٢٣ ٤٥٦٧", "+201201234567"],
  ["٠٠٢٠١٢٠١٢٣٤٥٦٧", "+201201234567"],
  ["۰۱۲۰۱۲۳۴۵۶۷", "+201201234567"],
  ["01012345678", "+201012345678"],
  ["01112345678", "+201112345678"],
  ["01512345678", "+201512345678"],
  ["010 1234 5678", "+201012345678"],
  ["+20 10 1234 5678", "+201012345678"],
  ["1512345678", "+201512345678"],
  ["20 11 1234 5678", "+201112345678"],
  ["٠١٠-١٢٣٤-٥٦٧٨", "+201012345678"],
  ["Tel: 01012345678", "+201012345678"],
  ["01312345678", "+201312345678"], // unknown prefix: accepted, only flagged
];

const REJECTED: [string, "too_short" | "too_long"][] = [
  ["", "too_short"],
  ["012", "too_short"],
  ["0120123456", "too_short"],
  ["120123456", "too_short"],
  ["+20 120 123", "too_short"],
  ["abc", "too_short"],
  ["012012345678", "too_long"],
  ["+20120123456789", "too_long"],
  ["0020120123456789", "too_long"],
  ["01201234567 01201234567", "too_long"],
  ["12012345678", "too_long"],
];

describe("parseEgyptPhone", () => {
  it(`covers at least 25 accepted variants (has ${ACCEPTED.length})`, () => {
    expect(ACCEPTED.length).toBeGreaterThanOrEqual(25);
  });

  it.each(ACCEPTED)("accepts %j → %s", (input, e164) => {
    const r = parseEgyptPhone(input);
    expect(r).toMatchObject({ ok: true, e164 });
  });

  it.each(REJECTED)("rejects %j as %s", (input, reason) => {
    expect(parseEgyptPhone(input)).toEqual({ ok: false, reason });
  });

  it("flags but does not block numbers outside the known mobile prefixes", () => {
    expect(parseEgyptPhone("01312345678")).toMatchObject({ ok: true, knownMobilePrefix: false });
    for (const p of ["010", "011", "012", "015"]) {
      expect(parseEgyptPhone(`${p}12345678`)).toMatchObject({ ok: true, knownMobilePrefix: true });
    }
  });

  it("returns the national form for display", () => {
    expect(parseEgyptPhone("+20 120 123 4567")).toMatchObject({ national: "01201234567" });
  });
});
