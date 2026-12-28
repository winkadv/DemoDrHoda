import { z } from "zod";
import { CLOUDINARY_URL_FORMAT } from "@/lib/cloudinary";

/**
 * Validated environment (plan 8.5). The app refuses to start on a missing or malformed value.
 * SITE_URL is the ONLY place the domain exists.
 */
const siteUrl = z
  .string()
  .url()
  .refine((v) => !v.endsWith("/"), "SITE_URL must not end with a slash")
  .refine((v) => new URL(v).pathname === "/", "SITE_URL must be an origin without a path");

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SITE_URL: siteUrl,
  /** Production image storage. Set it and MEDIA_URL is not used; empty means off. */
  CLOUDINARY_URL: z.string().regex(CLOUDINARY_URL_FORMAT, "CLOUDINARY_URL must look like cloudinary://<api key>:<api secret>@<cloud name>").or(z.literal("")).optional(),
  /** Public media base without Cloudinary: the local S3 bucket. */
  MEDIA_URL: z.string().url().refine((v) => !v.endsWith("/"), "MEDIA_URL must not end with a slash").optional(),
  DATABASE_URL: z.string().url().optional(),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters").optional(),
  /** Patient-data encryption (plan 10.2). Required by booking requests; checked again when used. */
  PII_ENC_KEYS: z.string().regex(/^[\w-]+:[A-Za-z0-9+/=]+(,[\w-]+:[A-Za-z0-9+/=]+)*$/, "PII_ENC_KEYS must be id:base64 pairs").optional(),
  PII_BIDX_KEY: z.string().min(32, "PII_BIDX_KEY must be at least 32 characters").optional(),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment: ${issues}`);
  }
  return result.data;
}

let cached: Env | undefined;
export function env(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
