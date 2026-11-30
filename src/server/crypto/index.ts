import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";

/**
 * Application-level encryption for patient data (plan 10.2): AES-256-GCM with key ids so keys can
 * rotate. Keys live only in the runtime environment, never in the database or backups.
 * Format: v1:<keyId>:<iv>:<ciphertext>:<tag> (base64url parts).
 */

export interface KeyRing { current: string; keys: Map<string, Buffer> }

/** Parses "id:base64key,id2:base64key2" (newest first). Each key must be 32 bytes. */
export function parseKeyRing(spec: string | undefined): KeyRing {
  if (!spec) throw new Error("PII_ENC_KEYS is not set");
  const keys = new Map<string, Buffer>();
  for (const part of spec.split(",").map((s) => s.trim()).filter(Boolean)) {
    const [id, b64] = part.split(":");
    const key = Buffer.from(b64 ?? "", "base64");
    if (!id || key.length !== 32) throw new Error(`Invalid key "${id}": expected id:base64 of 32 bytes`);
    keys.set(id, key);
  }
  const current = [...keys.keys()][0];
  if (!current) throw new Error("PII_ENC_KEYS has no keys");
  return { current, keys };
}

const b64u = (b: Buffer) => b.toString("base64url");

export function encrypt(plaintext: string, ring: KeyRing): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", ring.keys.get(ring.current)!, iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return ["v1", ring.current, b64u(iv), b64u(ct), b64u(cipher.getAuthTag())].join(":");
}

export function decrypt(payload: string, ring: KeyRing): string {
  const [v, keyId, iv, ct, tag] = payload.split(":");
  if (v !== "v1" || !keyId || !iv || !ct || !tag) throw new Error("Malformed ciphertext");
  const key = ring.keys.get(keyId);
  if (!key) throw new Error(`Unknown key id ${keyId}`);
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ct, "base64url")), decipher.final()]).toString("utf8");
}

/** Deterministic HMAC so staff can search by phone without storing it in clear (plan 7.3). */
export function blindIndex(value: string, key: string): string {
  if (!key || key.length < 32) throw new Error("PII_BIDX_KEY must be at least 32 characters");
  return createHmac("sha256", key).update(value).digest("hex");
}

/** One-way hash for IP addresses kept for abuse analysis. */
export const hashIp = (ip: string, key: string) => createHmac("sha256", key).update(`ip:${ip}`).digest("hex").slice(0, 32);
