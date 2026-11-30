import "server-only";
import { headers } from "next/headers";
import { parseKeyRing, type KeyRing } from "@/server/crypto";
import { DEFAULT_IP_HEADER, pickClientIp } from "@/lib/security/client-ip";

/** Client IP for rate limits and hashing: only the configured header is trusted (lib/security/client-ip). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return pickClientIp((n) => h.get(n), process.env.TRUSTED_IP_HEADER || DEFAULT_IP_HEADER);
}

let ring: KeyRing | undefined;
/** Encryption keys from the runtime environment only (plan 10.2). Throws when they are missing. */
export function piiKeys(): { ring: KeyRing; bidxKey: string } {
  ring ??= parseKeyRing(process.env.PII_ENC_KEYS);
  const bidxKey = process.env.PII_BIDX_KEY ?? "";
  if (bidxKey.length < 32) throw new Error("PII_BIDX_KEY must be at least 32 characters");
  return { ring, bidxKey };
}
