import { redirectOrNotFound } from "@/server/content/redirects";
import { localeFrom } from "@/server/content/page";

export const revalidate = 86400;
export function generateStaticParams() { return []; }
type Props = { params: Promise<{ locale: string; rest: string[] }> };

/** Unknown paths under /ar or /en: a stored redirect if one exists, otherwise the localized 404. */
export default async function CatchAll({ params }: Props) {
  const locale = await localeFrom(params);
  const { rest } = await params;
  return redirectOrNotFound(`/${locale}/${rest.join("/")}`);
}
