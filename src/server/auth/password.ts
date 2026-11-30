import { randomInt } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";

/**
 * Passwords (plan 10.2, v0.8): Argon2id with m=19 MiB, t=2, p=1. Temporary passwords are random and
 * shown once to the admin who created or reset the account; only the hash is stored.
 */
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (password: string) => hash(password, OPTIONS);

export async function verifyPassword(stored: string | null | undefined, password: string): Promise<boolean> {
  if (!stored) return false;
  try {
    return await verify(stored, password);
  } catch {
    return false;
  }
}

/** A hash to verify against when the username does not exist, so timing does not reveal accounts. */
let dummy: Promise<string> | undefined;
export const dummyHash = () => (dummy ??= hashPassword("not-a-real-password-0000"));

/** 20 characters without look-alikes (0/O, 1/l/I), easy to read out over the phone. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
export function generateTemporaryPassword(length = 20): string {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out.replace(/(.{5})(?=.)/g, "$1-");
}

const COMMON = new Set(["123456789012", "password1234", "qwertyuiop12", "drhodahatem1", "hodahatem123", "123456123456", "passwordpassword", "aaaaaaaaaaaa"]); // gitleaks:allow (a blocklist of weak passwords, not a secret)
export const MIN_PASSWORD_LENGTH = 12;

/** Returns a dictionary key for the first problem, or null when the new password is acceptable. */
export function passwordProblem(next: string, ctx: { username?: string | null; previousHash?: string | null } = {}): "tooShort" | "tooLong" | "containsUsername" | "common" | null {
  if (next.length < MIN_PASSWORD_LENGTH) return "tooShort";
  if (next.length > 200) return "tooLong";
  const lower = next.toLowerCase();
  if (ctx.username && ctx.username.length >= 3 && lower.includes(ctx.username.toLowerCase())) return "containsUsername";
  if (COMMON.has(lower) || /^(.)\1+$/.test(next)) return "common";
  return null;
}
