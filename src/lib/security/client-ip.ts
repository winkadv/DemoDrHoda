/**
 * Which header carries the visitor's IP (plan 10.2, Phase 7). Headers can be forged by anyone who
 * reaches the app directly, so exactly ONE configured header is trusted:
 * - production behind Cloudflare: TRUSTED_IP_HEADER=cf-connecting-ip, and the server firewall lets
 *   only Cloudflare's address ranges reach the origin (runbook, "Origin lock");
 * - otherwise (local, or Traefik without Cloudflare): x-real-ip, which Traefik overwrites.
 * Forged values only affect rate-limit buckets and IP hashes, never permissions.
 */
export const DEFAULT_IP_HEADER = "x-real-ip";

export function pickClientIp(get: (name: string) => string | null, configured = DEFAULT_IP_HEADER): string {
  const name = configured.toLowerCase();
  const raw = get(name);
  const value = name === "x-forwarded-for" ? raw?.split(",")[0] : raw;
  const ip = (value ?? "").trim();
  // Accept only something shaped like an IPv4 or IPv6 address.
  return /^[0-9a-fA-F:.]{2,45}$/.test(ip) ? ip : "0.0.0.0";
}
