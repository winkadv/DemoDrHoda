import { createHash } from "node:crypto";
import { splitKey, type CloudinaryConfig } from "@/lib/cloudinary";
import type { Storage } from "./storage";

const API = "https://api.cloudinary.com/v1_1";

/** Cloudinary request signature: sorted name=value pairs joined with "&", then the secret, SHA-1. */
export function signParams(params: Record<string, string>, apiSecret: string): string {
  const text = Object.entries(params).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join("&");
  return createHash("sha1").update(text + apiSecret).digest("hex");
}

/**
 * Same interface as the S3 storage. Public images are type "upload"; the private bucket (patient
 * photos) is type "authenticated", which Cloudinary refuses to serve without a signature, so those
 * are only read here, on the server. There is no delete code path (plan 10.1).
 */
export function createCloudinaryStorage(cfg: CloudinaryConfig, fetchImpl: typeof fetch = fetch, now = () => Math.floor(Date.now() / 1000)): Storage {
  const base = `${API}/${cfg.cloud}`;
  const type = (bucket: string) => (bucket === "media-public" ? "upload" : "authenticated");
  const signed = (params: Record<string, string>) => {
    const all = { ...params, timestamp: String(now()) };
    return { ...all, api_key: cfg.apiKey, signature: signParams(all, cfg.apiSecret) };
  };
  return {
    async put(bucket, key, body, contentType) {
      const { publicId } = splitKey(key);
      const form = new FormData();
      // Keys are content hashes: an existing image is identical, so it is kept.
      for (const [k, v] of Object.entries(signed({ public_id: publicId, type: type(bucket), overwrite: "false" }))) form.set(k, v);
      form.set("file", new Blob([body as unknown as BlobPart], { type: contentType }), key.split("/").pop());
      const res = await fetchImpl(`${base}/image/upload`, { method: "POST", body: form });
      if (!res.ok) throw new Error(`Cloudinary upload of ${key} failed: ${res.status} ${(await res.text()).slice(0, 300)}`);
    },
    async exists(bucket, key) {
      const auth = Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`).toString("base64");
      const res = await fetchImpl(`${base}/resources/image/${type(bucket)}/${splitKey(key).publicId}`, { headers: { authorization: `Basic ${auth}` } });
      if (res.ok) return true;
      if (res.status === 404) return false;
      throw new Error(`Cloudinary check of ${key} failed: ${res.status}`);
    },
    async get(bucket, key) {
      const { publicId, format } = splitKey(key);
      const query = new URLSearchParams(signed({ public_id: publicId, format, type: type(bucket) }));
      const res = await fetchImpl(`${base}/image/download?${query}`);
      return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
    },
  };
}
