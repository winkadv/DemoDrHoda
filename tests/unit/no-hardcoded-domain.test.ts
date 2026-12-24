// Plan 8.5: SITE_URL is the only source of the domain. No hardcoded site domain or stray absolute URL.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOTS = ["src", "scripts", "tailwind.config.ts", "next.config.ts"];
const SKIP = [/[\\/]vendor[\\/]/, /\.test\.tsx?$/, /[\\/]parity[\\/]/, /[\\/]fonts[\\/]fetch-readex\.mjs$/, /[\\/]tokens[\\/]/];
/** External services the app links to on purpose. */
const ALLOWED_HOSTS = ["wa.me", "www.google.com", "maps.google.com", "schema.org", "www.w3.org", "www.sitemaps.org", "www.youtube.com", "api.cloudflare.com", "res.cloudinary.com", "api.cloudinary.com", "fonts.googleapis.com", "localhost", "127.0.0.1", "nextjs.org", "example.com", "host.docker.internal"]; // example.com: RFC 2606 test host (local QA values); host.docker.internal: Docker's name for the host machine (local k6 run)

function files(p: string): string[] {
  if (!fs.existsSync(p)) return [];
  if (fs.statSync(p).isFile()) return [p];
  return fs.readdirSync(p).flatMap((n) => files(path.join(p, n)));
}

const sources = ROOTS.flatMap(files).filter((f) => /\.(ts|tsx|mjs|js|css|json)$/.test(f) && !SKIP.some((r) => r.test(f)));

describe("no hardcoded domain", () => {
  it("never mentions the candidate domains", () => {
    const hits = sources.filter((f) => /hodahatem\.|drhodahatem\./i.test(fs.readFileSync(f, "utf8")));
    expect(hits).toEqual([]);
  });
  it("only links to allowed external hosts", () => {
    const bad: string[] = [];
    for (const f of sources) {
      for (const m of fs.readFileSync(f, "utf8").matchAll(/https?:\/\/([a-z0-9.-]+)(\$\{)?/gi)) {
        const host = m[1]!.toLowerCase();
        if (m[2] || host.endsWith(".")) continue; // built from SITE_URL at runtime, e.g. `https://media.${host}`
        if (!ALLOWED_HOSTS.includes(host)) bad.push(`${f}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
