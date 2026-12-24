import { IMAGE_FORMAT, IMAGE_QUALITY } from "@/lib/image-loader";

/**
 * Cloudinary: production image storage and resizing. One setting, copied from the Cloudinary
 * dashboard: CLOUDINARY_URL=cloudinary://<api key>:<api secret>@<cloud name>. When it is not set
 * (development, CI) the app uses the S3 mock. Only the cloud name ever reaches a page.
 */
export const CLOUDINARY_DELIVERY = "https://res.cloudinary.com";
export const CLOUDINARY_URL_FORMAT = /^cloudinary:\/\/([A-Za-z0-9]+):([\w-]+)@([\w-]+)$/;

export interface CloudinaryConfig { cloud: string; apiKey: string; apiSecret: string }

export function cloudinaryConfig(value: string | undefined = process.env.CLOUDINARY_URL): CloudinaryConfig | null {
  if (!value) return null;
  const m = CLOUDINARY_URL_FORMAT.exec(value.trim());
  // Never include the value in the message: it holds the secret.
  if (!m) throw new Error("CLOUDINARY_URL must look like cloudinary://<api key>:<api secret>@<cloud name>");
  return { apiKey: m[1]!, apiSecret: m[2]!, cloud: m[3]! };
}

/** "media/ab12.png" → public id "media/ab12" and format "png" (Cloudinary ids have no extension). */
export function splitKey(key: string): { publicId: string; format: string } {
  const clean = key.replace(/^\/+/, "");
  const dot = clean.lastIndexOf(".");
  return { publicId: clean.slice(0, dot), format: clean.slice(dot + 1) };
}

/** Public image URL. Keys are content hashes, so the fixed "v1" version never goes stale. */
export function cloudinaryImageUrl(cloud: string, key: string, width?: number): string {
  const transform = width ? `c_limit,f_${IMAGE_FORMAT},q_${IMAGE_QUALITY},w_${width}/` : "";
  return `${CLOUDINARY_DELIVERY}/${cloud}/image/upload/${transform}v1/${key.replace(/^\/+/, "")}`;
}
