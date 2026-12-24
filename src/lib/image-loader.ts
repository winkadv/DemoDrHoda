/**
 * next/image loader for Cloudflare Image Transformations (plan 8.6).
 * src is the R2 object key; MEDIA_URL comes from the environment at runtime.
 * Fallback mode uses Next's built-in optimizer (config switch, plan 8.6).
 */
export interface LoaderInput { src: string; width: number }

/**
 * Owner requirement (v0.11, raised from 85): every image is delivered as WebP at quality 90. The quality is fixed
 * here and never lowered to meet performance targets; performance work goes into delivery,
 * caching and avoiding unnecessary downloads instead. tests/unit/image-sizes.test.ts guards both.
 */
export const IMAGE_FORMAT = "webp";
export const IMAGE_QUALITY = 90;

export function cloudflareImageUrl(mediaOrigin: string, { src, width }: LoaderInput): string {
  const key = src.replace(/^\/+/, "");
  return `${mediaOrigin}/cdn-cgi/image/width=${width},quality=${IMAGE_QUALITY},format=${IMAGE_FORMAT}/${key}`;
}

export function nextOptimizerUrl(mediaOrigin: string, { src, width }: LoaderInput): string {
  const key = src.replace(/^\/+/, "");
  return `/_next/image?url=${encodeURIComponent(`${mediaOrigin}/${key}`)}&w=${width}&q=${IMAGE_QUALITY}`;
}
