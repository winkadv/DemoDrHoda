// Plan 8.8 / Phase 1 gate: the Cloudflare setup is dry-run by default, idempotent, never deletes,
// keeps foreign rules, refuses --apply without a token and never prints secrets.
import { describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without types
import { run } from "../../scripts/cloudflare/setup.mjs";
// @ts-expect-error plain ESM script without types
import { DESCRIPTION_PREFIX } from "../../scripts/cloudflare/config.mjs";

const TOKEN = "cf-secret-token-123456";
const ENV = { SITE_URL: "https://drhodahatem.example", CF_ZONE_ID: "zone1", CF_ACCOUNT_ID: "acc1", CF_SETUP_TOKEN: TOKEN };

type Rule = { id?: string; description?: string; ratelimit?: { period: number } } & Record<string, unknown>;

/** A tiny stateful fake of the Cloudflare endpoints the script uses. */
function fakeCloudflare() {
  const state = {
    settings: { ssl: "full", always_use_https: "off", http3: "on", brotli: "on", rocket_loader: "on", email_obfuscation: "on", mirage: "off", polish: "lossless", transformations: "off" } as Record<string, string>,
    bot: { ai_bots_protection: "block", is_robots_txt_managed: true } as Record<string, unknown>,
    rulesets: { http_request_cache_settings: [{ id: "x1", description: "owner rule", expression: "true", action: "set_cache_settings" }], http_ratelimit: [] } as Record<string, Rule[]>,
    buckets: [{ name: "backups" }] as { name: string }[],
    domains: [] as { domain: string }[],
    calls: [] as string[],
    deletes: 0,
  };
  const ok = (result: unknown) => new Response(JSON.stringify({ success: true, result }), { status: 200 });
  const fetchImpl = async (url: string, init: RequestInit) => {
    const u = new URL(url), p = u.pathname.replace("/client/v4", ""), m = init.method || "GET";
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    state.calls.push(`${m} ${p}`);
    if (m === "DELETE") { state.deletes++; return ok(null); }
    let r: RegExpMatchArray | null;
    if ((r = p.match(/^\/zones\/zone1\/settings\/(\w+)$/))) {
      if (m === "PATCH") state.settings[r[1]!] = body.value;
      return ok({ id: r[1], value: state.settings[r[1]!] });
    }
    if (p === "/zones/zone1/bot_management") { if (m === "PUT") Object.assign(state.bot, body); return ok(state.bot); }
    if ((r = p.match(/^\/zones\/zone1\/rulesets\/phases\/(\w+)\/entrypoint$/))) {
      if (m === "PUT") state.rulesets[r[1]!] = body.rules.map((x: object, i: number) => ({ id: `r${i}`, ...x }));
      return ok({ rules: state.rulesets[r[1]!] });
    }
    if (p === "/accounts/acc1/r2/buckets") { if (m === "POST") state.buckets.push({ name: body.name }); return ok({ buckets: state.buckets }); }
    if (p === "/accounts/acc1/r2/buckets/media-public/domains/custom") { if (m === "POST") state.domains.push({ domain: body.domain }); return ok({ domains: state.domains }); }
    return new Response(JSON.stringify({ success: false }), { status: 404 });
  };
  return { state, fetchImpl };
}

describe("cloudflare setup", () => {
  it("dry run plans changes but writes nothing", async () => {
    const cf = fakeCloudflare();
    const changes = await run({ env: ENV, fetchImpl: cf.fetchImpl, log: () => {} });
    expect(changes.length).toBeGreaterThan(5);
    expect(cf.state.calls.filter((c) => !c.startsWith("GET"))).toEqual([]);
  });

  it("apply converges, and a second run changes nothing (idempotent)", async () => {
    const cf = fakeCloudflare();
    await run({ env: ENV, apply: true, fetchImpl: cf.fetchImpl, log: () => {} });
    expect(cf.state.settings.ssl).toBe("strict");
    expect(cf.state.settings.rocket_loader).toBe("off");
    expect(cf.state.bot).toMatchObject({ ai_bots_protection: "disabled", is_robots_txt_managed: false });
    expect(cf.state.buckets.map((b) => b.name).sort()).toEqual(["backups", "media-private", "media-public"]);
    expect(cf.state.domains).toEqual([{ domain: "media.drhodahatem.example" }]);
    const second = await run({ env: ENV, apply: true, fetchImpl: cf.fetchImpl, log: () => {} });
    expect(second).toEqual([]);
  });

  it("never deletes and keeps rules it does not own; bypass rule is last", async () => {
    const cf = fakeCloudflare();
    await run({ env: ENV, apply: true, fetchImpl: cf.fetchImpl, log: () => {} });
    expect(cf.state.deletes).toBe(0);
    const rules = cf.state.rulesets.http_request_cache_settings!;
    expect(rules[0]).toMatchObject({ description: "owner rule" });
    expect(rules.at(-1)!.description).toMatch(/bypass/);
    expect(rules.filter((r) => String(r.description).startsWith(DESCRIPTION_PREFIX))).toHaveLength(5);
  });

  it("uses a 10 second window on the Free plan", async () => {
    const cf = fakeCloudflare();
    await run({ env: { ...ENV, CF_PLAN: "free" }, apply: true, fetchImpl: cf.fetchImpl, log: () => {} });
    expect(cf.state.rulesets.http_ratelimit![0]!.ratelimit!.period).toBe(10);
  });

  it("refuses --apply without a token and never logs secrets", async () => {
    const cf = fakeCloudflare();
    await expect(run({ env: { ...ENV, CF_SETUP_TOKEN: "" }, apply: true, fetchImpl: cf.fetchImpl, log: () => {} })).rejects.toThrow(/CF_SETUP_TOKEN/);
    const lines: string[] = [];
    await run({ env: ENV, apply: true, fetchImpl: cf.fetchImpl, log: (l: string) => lines.push(l) });
    expect(lines.join("\n")).not.toContain(TOKEN);
  });
});
