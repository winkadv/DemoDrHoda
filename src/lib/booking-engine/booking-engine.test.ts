import { describe, expect, it } from "vitest";
import { availableDays, interpolate, isBookableDay, makeBookingRef, makeIcs, todayIn } from "./index";
import { originalClinics, originalDays } from "../../../tests/unit/reference-code";

const clinics = originalClinics();
const pad = (n: number) => String(n).padStart(2, "0");
const isoLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

describe("availableDays (date only)", () => {
  it("matches the reference's days() for 400 consecutive days and every clinic (differential)", () => {
    const original = originalDays();
    const start = new Date(2026, 0, 1, 10, 0, 0);
    for (let i = 0; i < 400; i++) {
      const now = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 10);
      for (const [key, c] of Object.entries(clinics)) {
        expect(availableDays(isoLocal(now), { weekdays: c.dow }), `${key} ${isoLocal(now)}`).toEqual(original(key, now));
      }
    }
  });

  it("offers Cairo's Saturdays from the day after 2026-10-14 (9 fit in the 60-day horizon, as in the reference)", () => {
    const days = availableDays("2026-10-14", { weekdays: clinics.cairo!.dow });
    expect(days).toHaveLength(9);
    expect(days[0]).toBe("2026-10-17");
    expect(days.every((d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 6)).toBe(true);
  });

  it("removes closures and never goes beyond the horizon", () => {
    const days = availableDays("2026-10-14", { weekdays: [6], closures: ["2026-10-24"] });
    expect(days).not.toContain("2026-10-24");
    expect(days.at(-1)! <= "2026-12-13").toBe(true);
    expect(availableDays("2026-10-14", { weekdays: [6], horizonDays: 7 })).toEqual(["2026-10-17"]);
  });

  it("validates a submitted date on the server", () => {
    const rules = { weekdays: clinics.tanta!.dow };
    expect(isBookableDay("2026-10-18", "2026-10-14", rules)).toBe(true); // Sunday
    expect(isBookableDay("2026-10-16", "2026-10-14", rules)).toBe(false); // Friday
    expect(isBookableDay("2026-10-14", "2026-10-14", rules)).toBe(false); // today is not offered
    expect(isBookableDay("2027-01-31", "2026-10-14", rules)).toBe(false); // beyond 60 days
  });

  it("computes today in Africa/Cairo regardless of the server timezone", () => {
    expect(todayIn("Africa/Cairo", new Date("2026-10-14T22:30:00Z"))).toBe("2026-10-15");
    expect(todayIn("Africa/Cairo", new Date("2026-10-14T20:30:00Z"))).toBe("2026-10-14");
  });
});

describe("booking reference, message and calendar", () => {
  it("builds references like HH-TA-7K3Q9 from Crockford base32", () => {
    const ref = makeBookingRef("tanta", () => new Uint8Array([7, 20, 3, 23, 9]));
    expect(ref).toBe("HH-TA-7M3Q9"); // 7→7, 20→M, 3→3, 23→Q, 9→9
    expect(ref).toMatch(/^HH-TA-[0-9A-HJKMNP-TV-Z]{5}$/);
  });

  it("interpolates templates", () => {
    expect(interpolate("Hello {clinic}, ref {ref}", { clinic: "Tanta", ref: "HH-TA-1" })).toBe("Hello Tanta, ref HH-TA-1");
  });

  it("creates an all-day tentative ICS entry without a time or timezone", () => {
    const ics = makeIcs({ ref: "HH-CA-AB123", date: "2026-10-17", summary: "Appointment request: Dr. Hoda Hatem, Cairo", location: "CMC Mall, Cairo", stamp: new Date("2026-10-14T08:00:00Z") });
    expect(ics).toContain("DTSTART;VALUE=DATE:20261017\r\n");
    expect(ics).toContain("DTEND;VALUE=DATE:20261018\r\n");
    expect(ics).toContain("STATUS:TENTATIVE");
    expect(ics).toContain("UID:HH-CA-AB123");
    expect(ics).toContain("SUMMARY:Appointment request: Dr. Hoda Hatem\\, Cairo");
    expect(ics).not.toMatch(/DTSTART:\d{8}T/);
    expect(ics.split("\r\n")[0]).toBe("BEGIN:VCALENDAR");
  });
});
