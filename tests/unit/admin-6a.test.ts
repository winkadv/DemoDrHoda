import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ar } from "@/i18n/admin/ar";
import { en } from "@/i18n/admin/en";
import { adminT } from "@/i18n/admin";
import { can, canGrant, clinicsFor, type Principal } from "@/server/rbac/principal";
import { ALL_PERMISSIONS, MODULES, permissionsOf } from "@/server/rbac/permissions";
import { generateTemporaryPassword, passwordProblem } from "@/server/auth/password";

const principal = (grants: Principal["grants"], extra: Partial<Principal> = {}): Principal => ({ userId: "u", name: "U", username: "u", adminLocale: "en", isOwner: false, mustChangePassword: false, grants, ...extra });

describe("admin dictionaries (plan 9.1)", () => {
  it("Arabic and English have exactly the same keys and no empty values", () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
    for (const [k, v] of [...Object.entries(en), ...Object.entries(ar)]) expect(v.trim(), k).not.toBe("");
  });
  it("never use an em dash", () => {
    for (const v of [...Object.values(en), ...Object.values(ar)]) expect(v).not.toContain("—");
  });
  it("every module and permission action has a label", () => {
    for (const m of MODULES) expect(en).toHaveProperty(`module.${m}`);
    for (const p of ALL_PERMISSIONS) expect(en).toHaveProperty(`perm.${p.split(".")[1]}`);
  });
  it("interpolates with Arabic-Indic digits in Arabic", () => {
    expect(adminT("ar")("app.page", { n: 2, total: 10 })).toBe("صفحة ٢ من ١٠");
    expect(adminT("en")("app.page", { n: 2, total: 10 })).toBe("Page 2 of 10");
  });
});

describe("permissions (plan 9.3)", () => {
  it("clinic-scoped permissions respect the clinic; others ignore it", () => {
    const p = principal({ "booking.view": ["tanta"], "lead.view": "*" });
    expect(can(p, "booking.view", "tanta")).toBe(true);
    expect(can(p, "booking.view", "cairo")).toBe(false);
    expect(can(p, "booking.view")).toBe(true);
    expect(clinicsFor(p, "booking.view")).toEqual(["tanta"]);
    expect(can(p, "lead.view")).toBe(true);
    expect(can(p, "booking.view_pii", "tanta")).toBe(false);
  });
  it("nothing is allowed without a grant, and nothing at all while a password change is pending", () => {
    expect(can(principal({}), "dashboard.view")).toBe(false);
    expect(clinicsFor(principal({}), "booking.view")).toEqual([]);
    expect(can(principal({ "booking.view": "*" }, { mustChangePassword: true }), "booking.view")).toBe(false);
  });
  it("booking access never implies lead access, and the reverse", () => {
    const booking = principal(Object.fromEntries(permissionsOf("booking").map((p) => [p, "*"])));
    const lead = principal(Object.fromEntries(permissionsOf("lead").map((p) => [p, "*"])));
    for (const p of permissionsOf("lead")) expect(can(booking, p)).toBe(false);
    for (const p of permissionsOf("booking")) expect(can(lead, p)).toBe(false);
  });
  it("anti-escalation: only grant what you hold, for the clinics you hold; only the Owner grants all clinics or user/role management", () => {
    const tantaAdmin = principal({ "booking.view": ["tanta"], "lead.view": "*", "user.create": "*", "user.edit": "*" });
    expect(canGrant(tantaAdmin, "booking.view", "tanta")).toBe(true);
    expect(canGrant(tantaAdmin, "booking.view", "cairo")).toBe(false);
    expect(canGrant(tantaAdmin, "booking.view", null)).toBe(false);
    expect(canGrant(tantaAdmin, "lead.view", null)).toBe(true);
    expect(canGrant(tantaAdmin, "booking.export", "tanta")).toBe(false);
    expect(canGrant(tantaAdmin, "user.create", null)).toBe(false);
    expect(canGrant(principal({}, { isOwner: true }), "role.edit", null)).toBe(true);
  });
});

describe("passwords", () => {
  it("one-time passwords are 20 unambiguous characters in groups of five", () => {
    const pw = generateTemporaryPassword();
    expect(pw).toMatch(/^[A-HJ-NP-Za-km-z2-9]{5}(-[A-HJ-NP-Za-km-z2-9]{5}){3}$/);
    expect(new Set(Array.from({ length: 50 }, generateTemporaryPassword)).size).toBe(50);
  });
  it("new passwords: at least 12 characters, not the username, not trivial", () => {
    expect(passwordProblem("short")).toBe("tooShort");
    expect(passwordProblem("my-name-is-hoda-123", { username: "hoda" })).toBe("containsUsername");
    expect(passwordProblem("aaaaaaaaaaaaaa")).toBe("common");
    expect(passwordProblem("password1234")).toBe("common");
    expect(passwordProblem("a quiet morning in tanta")).toBeNull();
  });
});

describe("every admin page, action and route checks permissions (plan 9.3, static)", () => {
  const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  it("admin pages call requireUser or authorize (only sign-in is public)", () => {
    const pages = files("src/app/(admin)").filter((f) => /page\.tsx$/.test(f));
    expect(pages.length).toBeGreaterThan(5);
    for (const f of pages) {
      if (f.includes(`${path.sep}sign-in${path.sep}`)) continue;
      expect(fs.readFileSync(f, "utf8"), f).toMatch(/\b(requireUser|authorize)\(/);
    }
  });
  it("admin route handlers answer 404 without permission", () => {
    for (const f of files("src/app/(admin)").filter((x) => /route\.ts$/.test(x))) expect(fs.readFileSync(f, "utf8"), f).toMatch(/authorizeRoute\(/);
  });
  it("every exported admin server action starts with requireUser or authorize", () => {
    for (const f of files("src/server/actions/admin")) {
      const src = fs.readFileSync(f, "utf8");
      const fns = src.split(/export async function /).slice(1);
      for (const body of fns) {
        const name = body.slice(0, body.indexOf("("));
        if (name === "signInAction") continue; // the one public action, documented in the file
        const head = body.slice(0, 400);
        expect(head, `${f}: ${name}`).toMatch(/await (requireUser|authorize)\(/);
      }
    }
  });
});
