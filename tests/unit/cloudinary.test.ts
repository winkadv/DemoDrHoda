import { afterEach, describe, expect, it, vi } from "vitest";
import { cloudinaryConfig, cloudinaryImageUrl, splitKey } from "@/lib/cloudinary";
import { mediaImg, mediaSrc } from "@/lib/media-url";
import { parseEnv } from "@/env";
import { createCloudinaryStorage, signParams } from "@/server/media/cloudinary-storage";

const cfg = { cloud: "demo", apiKey: "123", apiSecret: "abcd" };
const reply = (status: number, body: BodyInit = "{}") => vi.fn<typeof fetch>(async () => new Response(body, { status }));
afterEach(() => vi.unstubAllEnvs());

describe("Cloudinary settings and URLs", () => {
  it("reads CLOUDINARY_URL and never repeats a bad value, which may hold the secret", () => {
    expect(cloudinaryConfig("cloudinary://123:abcd@demo")).toEqual(cfg);
    expect(cloudinaryConfig("")).toBeNull();
    expect(() => cloudinaryConfig("123:topsecret@demo")).toThrow(/^(?!.*topsecret)/);
    expect(() => parseEnv({ SITE_URL: "https://x.com", CLOUDINARY_URL: "demo" })).toThrow(/CLOUDINARY_URL/);
  });
  it("splits keys into public id and format", () => expect(splitKey("media/ab12.png")).toEqual({ publicId: "media/ab12", format: "png" }));
  it("serves WebP at quality 90 with a srcset, and never the key or secret", () => {
    vi.stubEnv("CLOUDINARY_URL", "cloudinary://123:abcd@demo");
    expect(mediaSrc("media/ab12.png")).toBe("https://res.cloudinary.com/demo/image/upload/v1/media/ab12.png");
    expect(cloudinaryImageUrl("demo", "media/ab12.png", 640)).toBe("https://res.cloudinary.com/demo/image/upload/c_limit,f_webp,q_90,w_640/v1/media/ab12.png");
    const p = mediaImg({ key: "media/ab12.png", width: 1400 }, "heroPhoto");
    // The transformation itself contains commas, so entries are separated by ", " (comma and space).
    for (const e of p.srcSet!.split(", ")) expect(e).toMatch(/^https:\/\/res\.cloudinary\.com\/demo\/image\/upload\/c_limit,f_webp,q_90,w_(\d+)\/v1\/media\/ab12\.png \1w$/);
    expect(JSON.stringify(p)).not.toMatch(/abcd|123/);
  });
});

describe("Cloudinary storage", () => {
  it("signs like the examples in Cloudinary's documentation", () => {
    expect(signParams({ timestamp: "1315060510" }, "abcd")).toBe("a21ad0f63beb4de2e5575204b79ab90bffb02c10");
    expect(signParams({ timestamp: "1315060510", public_id: "sample_image", eager: "w_400,h_300,c_pad|w_260,h_200,c_crop" }, "abcd")).toBe("bfd09f95f331f558cbd1320e67aa8d488770583e");
  });
  it("uploads public images as upload and patient photos as authenticated", async () => {
    for (const [bucket, type] of [["media-public", "upload"], ["media-private", "authenticated"], ["anything-else", "authenticated"]] as const) {
      const f = reply(200);
      await createCloudinaryStorage(cfg, f, () => 1315060510).put(bucket, "media/ab12.png", new Uint8Array([1, 2]), "image/png");
      const [url, init] = f.mock.calls[0]!;
      const form = init!.body as FormData;
      expect(url).toBe("https://api.cloudinary.com/v1_1/demo/image/upload");
      expect([form.get("public_id"), form.get("type"), form.get("overwrite"), form.get("api_key")]).toEqual(["media/ab12", type, "false", "123"]);
      expect(form.get("signature")).toBe(signParams({ public_id: "media/ab12", type, overwrite: "false", timestamp: "1315060510" }, "abcd"));
      expect((form.get("file") as File).size).toBe(2);
      expect([...form.values()]).not.toContain("abcd");
    }
  });
  it("reports a refused upload", async () => {
    await expect(createCloudinaryStorage(cfg, reply(401, "Invalid Signature")).put("media-public", "media/a.png", new Uint8Array(1), "image/png")).rejects.toThrow(/401 Invalid Signature/);
  });
  it("exists: true, false, and an error when Cloudinary cannot answer", async () => {
    expect(await createCloudinaryStorage(cfg, reply(200)).exists("media-public", "media/a.png")).toBe(true);
    expect(await createCloudinaryStorage(cfg, reply(404)).exists("media-public", "media/a.png")).toBe(false);
    await expect(createCloudinaryStorage(cfg, reply(420)).exists("media-public", "media/a.png")).rejects.toThrow(/420/);
  });
  it("downloads a private original with a signed request", async () => {
    const f = reply(200, "photo");
    const bytes = await createCloudinaryStorage(cfg, f, () => 1).get("media-private", "private/ab.jpg");
    expect(new TextDecoder().decode(bytes!)).toBe("photo");
    const q = new URL(String(f.mock.calls[0]![0])).searchParams;
    expect(Object.fromEntries(q)).toEqual({ public_id: "private/ab", format: "jpg", type: "authenticated", timestamp: "1", api_key: "123", signature: signParams({ public_id: "private/ab", format: "jpg", type: "authenticated", timestamp: "1" }, "abcd") });
    expect(await createCloudinaryStorage(cfg, reply(404)).get("media-private", "private/ab.jpg")).toBeNull();
  });
});
