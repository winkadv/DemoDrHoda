/**
 * Every absolute URL in the app is built here from SITE_URL (plan 8.5).
 * Pure functions take the origin explicitly so they are trivially testable.
 */

export function absoluteUrl(siteUrl: string, path: string): string {
  if (!path.startsWith("/")) throw new Error(`Path must start with "/": ${path}`);
  return path === "/" ? `${siteUrl}/` : `${siteUrl}${path}`;
}

/** MEDIA_URL if set, else https://media.<SITE_URL host>. */
export function mediaOrigin(siteUrl: string, mediaUrl?: string): string {
  if (mediaUrl) return mediaUrl;
  const u = new URL(siteUrl);
  return `${u.protocol}//media.${u.host}`;
}
