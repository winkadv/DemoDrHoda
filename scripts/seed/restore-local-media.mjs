/** Restore the reference images to the local S3 mock without changing database rows. */
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { AwsClient } from "aws4fetch";

const endpoint = process.env.S3_ENDPOINT ?? "http://localhost:9090";
const host = new URL(endpoint).hostname;
if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
  throw new Error("This script only restores media to a local S3 endpoint.");
}

const client = new AwsClient({
  accessKeyId: process.env.S3_ACCESS_KEY_ID || "anonymous",
  secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "anonymous",
  service: "s3",
  region: process.env.S3_REGION ?? "auto",
});

let restored = 0;
for (const dir of ["reference/assets", "reference/pics"]) {
  for (const name of await readdir(dir)) {
    const ext = path.extname(name).toLowerCase();
    if (ext !== ".png" && ext !== ".jpg" && ext !== ".jpeg") continue;
    const bytes = await readFile(path.join(dir, name));
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
    const url = `${endpoint}/media-public/media/${hash}${ext}`;
    const existing = await client.fetch(url, { method: "HEAD" });
    if (existing.ok) continue;
    const response = await client.fetch(url, {
      method: "PUT",
      body: bytes,
      headers: { "content-type": ext === ".png" ? "image/png" : "image/jpeg" },
    });
    if (!response.ok) throw new Error(`Failed to restore ${name}: HTTP ${response.status}`);
    restored++;
    console.log(`Restored ${name}`);
  }
}
console.log(`Restored ${restored} reference image${restored === 1 ? "" : "s"}.`);
