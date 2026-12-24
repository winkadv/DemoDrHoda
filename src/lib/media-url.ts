import { mediaOrigin } from "@/lib/site-url";
import { cloudflareImageUrl } from "@/lib/image-loader";
import { cloudinaryConfig, cloudinaryImageUrl } from "@/lib/cloudinary";
import { IMAGE_SIZES, srcsetWidths, type ImageSlot } from "@/lib/image-sizes";

/**
 * Public URL of a media object (plan 8.6). With CLOUDINARY_URL (production) images come from
 * Cloudinary, resized there. Otherwise MEDIA_URL points at the local S3 mock, and the performance
 * checks resize through a stand-in (IMAGE_TRANSFORMS=cloudflare).
 */
export function mediaSrc(key: string, opts: { width?: number } = {}): string {
  const cloudinary = cloudinaryConfig();
  if (cloudinary) return cloudinaryImageUrl(cloudinary.cloud, key, opts.width);
  const origin = mediaOrigin(process.env.SITE_URL ?? "http://localhost", process.env.MEDIA_URL);
  if (process.env.IMAGE_TRANSFORMS === "cloudflare" && opts.width) return cloudflareImageUrl(origin, { src: key, width: opts.width });
  return `${origin}/${key}`;
}

/** srcset for responsive images when resizing is available (else undefined). */
export function mediaSrcSet(key: string, widths: number[]): string | undefined {
  if (!(cloudinaryConfig() || process.env.IMAGE_TRANSFORMS === "cloudflare") || !widths.length) return undefined;
  return widths.map((w) => `${mediaSrc(key, { width: w })} ${w}w`).join(", ");
}

export type ImgProps = { src?: string; srcSet?: string; sizes?: string };

/**
 * `src`, `srcSet` and `sizes` for an <img> in a known slot (Phase 8). With transformations on, the
 * browser picks a resized AVIF/WebP from srcset; `src` is a mid-size fallback. Without them, only
 * the original `src` is emitted (local development, parity runs). Missing media emits no source.
 */
export function mediaImg(m: { key: string; width: number } | undefined, slot: ImageSlot): ImgProps {
  if (!m) return {};
  const srcSet = mediaSrcSet(m.key, srcsetWidths(m.width));
  if (!srcSet) return { src: mediaSrc(m.key) };
  return { src: mediaSrc(m.key, { width: Math.min(m.width || 1080, 1080) }), srcSet, sizes: IMAGE_SIZES[slot] };
}
