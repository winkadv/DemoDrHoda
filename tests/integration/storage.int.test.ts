// Media storage against the local S3 mock (stand-in for R2, plan 8.6). Skipped when it is not running.
import { describe, expect, it } from "vitest";
import crypto from "node:crypto";
import { createStorage } from "@/server/media/storage";

const endpoint = process.env.S3_ENDPOINT ?? "http://localhost:9090";
const reachable = await fetch(endpoint).then(() => true).catch(() => false);

describe.skipIf(!reachable)("S3-compatible storage", () => {
  const storage = createStorage({ endpoint, accessKeyId: "test", secretAccessKey: "test" });

  it("puts, finds and reads back an object", async () => {
    const key = `test/${crypto.randomBytes(6).toString("hex")}.txt`;
    const body = new TextEncoder().encode("hello media");
    expect(await storage.exists("media-public", key)).toBe(false);
    await storage.put("media-public", key, body, "text/plain");
    expect(await storage.exists("media-public", key)).toBe(true);
    expect(new TextDecoder().decode((await storage.get("media-public", key))!)).toBe("hello media");
  });

  it("exposes no delete operation (plan 10.1)", () => {
    expect(Object.keys(storage).sort()).toEqual(["exists", "get", "put"]);
  });
});
