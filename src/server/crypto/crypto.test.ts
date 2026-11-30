import { describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { blindIndex, decrypt, encrypt, parseKeyRing } from "./index";

const k = () => randomBytes(32).toString("base64");

describe("patient data encryption", () => {
  it("round-trips and never contains the plaintext", () => {
    const ring = parseKeyRing(`k1:${k()}`);
    const ct = encrypt("+201012345678", ring);
    expect(ct).not.toContain("1012345678");
    expect(decrypt(ct, ring)).toBe("+201012345678");
  });
  it("uses a fresh IV each time", () => {
    const ring = parseKeyRing(`k1:${k()}`);
    expect(encrypt("same", ring)).not.toBe(encrypt("same", ring));
  });
  it("detects tampering", () => {
    const ring = parseKeyRing(`k1:${k()}`);
    const parts = encrypt("secret", ring).split(":");
    parts[3] = Buffer.from("tampered").toString("base64url");
    expect(() => decrypt(parts.join(":"), ring)).toThrow();
  });
  it("decrypts with an older key after rotation", () => {
    const old = `k1:${k()}`;
    const ct = encrypt("legacy", parseKeyRing(old));
    const rotated = parseKeyRing(`k2:${k()},${old}`);
    expect(rotated.current).toBe("k2");
    expect(decrypt(ct, rotated)).toBe("legacy");
    expect(encrypt("new", rotated).startsWith("v1:k2:")).toBe(true);
  });
  it("rejects malformed key rings", () => {
    expect(() => parseKeyRing(undefined)).toThrow();
    expect(() => parseKeyRing("k1:c2hvcnQ=")).toThrow(/32 bytes/);
  });
  it("blind index is deterministic per key", () => {
    const key = "x".repeat(32);
    expect(blindIndex("+201012345678", key)).toBe(blindIndex("+201012345678", key));
    expect(blindIndex("+201012345678", key)).not.toBe(blindIndex("+201012345678", "y".repeat(32)));
  });
});
