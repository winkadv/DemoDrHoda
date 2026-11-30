// Phase 4: global contacts (v0.5 decision 3) and redirects, against real Postgres.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@/server/db/schema";
import * as q from "@/server/queries";
import { seed } from "../../scripts/seed/seed";
import { saveContacts } from "@/server/settings/contacts";
import { liveSocials, readContacts } from "@/lib/content/settings";
import { createTestDb, type TestDb } from "./helpers";

let t: TestDb;
let appDb: ReturnType<TestDb["appDb"]>;
beforeAll(async () => { t = await createTestDb(); appDb = t.appDb(); await seed(appDb, { log: () => {} }); });
afterAll(async () => { await t?.drop(); });

describe("global contacts (v0.5 decision 3)", () => {
  it("are empty after the seed, so every contact element is hidden", async () => {
    const settings = await q.loadSettings(appDb);
    expect(readContacts(settings)).toEqual({ phoneE164: null, whatsappE164: null });
    expect(liveSocials(settings)).toEqual([]);
  });

  it("saveContacts normalizes numbers, keeps socials in order and returns the settings invalidation", async () => {
    const r = await saveContacts(appDb, {
      phone: "0120 123 4567", whatsapp: "+20 (100) 222-3333",
      socials: [{ name: "Instagram", url: "https://instagram.com/drhoda" }, { name: "Facebook", url: "" }],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.invalidation.tags).toContain("settings");
    const settings = await q.loadSettings(appDb);
    expect(readContacts(settings)).toEqual({ phoneE164: "+201201234567", whatsappE164: "+201002223333" });
    expect(liveSocials(settings)).toEqual([{ name: "Instagram", url: "https://instagram.com/drhoda" }]);
  });

  it("invalid input changes nothing", async () => {
    const before = await q.loadSettings(appDb);
    const r = await saveContacts(appDb, { phone: "0120", whatsapp: "", socials: [{ name: "X", url: "http://insecure.example" }] });
    expect(r).toEqual({ ok: false, errors: { phone: "phoneShort", "socials.0.url": "socialUrl" } });
    expect(await q.loadSettings(appDb)).toEqual(before);
  });

  it("clearing a number hides it again", async () => {
    await saveContacts(appDb, { phone: "", whatsapp: "", socials: [] });
    expect(readContacts(await q.loadSettings(appDb))).toEqual({ phoneE164: null, whatsappE164: null });
  });
});

describe("redirects", () => {
  it("active redirects are listed by old path; archived ones are not", async () => {
    const db = appDb;
    await db.insert(s.redirect).values([
      { fromPath: "/en/techniques/elite-old", toPath: "/en/techniques/elite-plus" },
      { fromPath: "/en/old-archived", toPath: "/en", archivedAt: new Date() },
    ]);
    const map = await q.loadRedirects(db);
    expect(map["/en/techniques/elite-old"]).toEqual({ to: "/en/techniques/elite-plus", status: 301 });
    expect(map["/en/old-archived"]).toBeUndefined();
  });
});
