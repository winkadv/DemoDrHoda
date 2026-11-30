import { describe, expect, it } from "vitest";
import { contactsSchema } from "@/server/admin/clinics";

const base = { phone: "", whatsapp: "", mapUrl: "", gbpUrl: "", lat: "", lng: "" };
const error = (lat: string, lng: string) => {
  const r = contactsSchema.safeParse({ ...base, lat, lng });
  return r.success ? null : r.error.issues[0]!.message;
};

describe("clinic coordinates", () => {
  it("accepts empty values and numbers in range, stored with six decimals", () => {
    expect(error("", "")).toBeNull();
    const r = contactsSchema.safeParse({ ...base, lat: "30.7865", lng: "-31" });
    expect(r.success && [r.data.lat, r.data.lng]).toEqual(["30.786500", "-31.000000"]);
    expect(error("-90", "180")).toBeNull();
  });
  it("names the field that is wrong: text or out-of-range numbers", () => {
    expect(error("abc", "31")).toBe("badLatitude");
    expect(error("90.1", "31")).toBe("badLatitude");
    expect(error("30", "181")).toBe("badLongitude");
    expect(error("30", "east")).toBe("badLongitude");
  });
});
