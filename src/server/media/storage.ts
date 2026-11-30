import { AwsClient } from "aws4fetch";

/**
 * S3-compatible object storage (Cloudflare R2 in production, a mock locally), plan 8.6.
 * The app only ever writes and reads objects; there is no delete code path (plan 10.1).
 */
export interface StorageConfig { endpoint: string; accessKeyId: string; secretAccessKey: string; region?: string }

export function storageFromEnv(env: Record<string, string | undefined> = process.env): StorageConfig {
  const endpoint = env.S3_ENDPOINT;
  if (!endpoint) throw new Error("S3_ENDPOINT is not set");
  return { endpoint: endpoint.replace(/\/$/, ""), accessKeyId: env.S3_ACCESS_KEY_ID ?? "", secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? "", region: env.S3_REGION ?? "auto" };
}

export function createStorage(cfg: StorageConfig) {
  const client = new AwsClient({ accessKeyId: cfg.accessKeyId || "anonymous", secretAccessKey: cfg.secretAccessKey || "anonymous", service: "s3", region: cfg.region ?? "auto" });
  const url = (bucket: string, key: string) => `${cfg.endpoint}/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
  return {
    async put(bucket: string, key: string, body: Uint8Array, contentType: string): Promise<void> {
      const res = await client.fetch(url(bucket, key), {
        method: "PUT",
        body: body as unknown as BodyInit,
        headers: { "content-type": contentType, "cache-control": "public, max-age=31536000, immutable" },
      });
      if (!res.ok) throw new Error(`PUT ${bucket}/${key} failed: ${res.status} ${await res.text()}`);
    },
    async exists(bucket: string, key: string): Promise<boolean> {
      const res = await client.fetch(url(bucket, key), { method: "HEAD" });
      return res.ok;
    },
    async get(bucket: string, key: string): Promise<Uint8Array | null> {
      const res = await client.fetch(url(bucket, key));
      return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
    },
  };
}
export type Storage = ReturnType<typeof createStorage>;
