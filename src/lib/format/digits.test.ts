import { describe, expect, it } from "vitest";
import { normalizeDigits, toArabicDigits } from "./digits";

describe("digits", () => {
  it("converts to Arabic-Indic digits", () => {
    expect(toArabicDigits("01")).toBe("٠١");
    expect(toArabicDigits(2026)).toBe("٢٠٢٦");
  });
  it("normalizes Arabic-Indic input to ASCII digits", () => {
    expect(normalizeDigits("٠١٠ ١٢٣٤")).toBe("010 1234");
    expect(normalizeDigits("01٠1")).toBe("0101");
  });
});
