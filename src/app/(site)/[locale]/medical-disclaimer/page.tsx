import { LegalPage, legalMetadata } from "@/components/templates/LegalPage";
import { localeFrom } from "@/server/content/page";

export const revalidate = 86400;
type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  return legalMetadata(await localeFrom(params), "medical-disclaimer");
}

export default async function Page({ params }: Props) {
  return <LegalPage locale={await localeFrom(params)} pageKey="medical-disclaimer" />;
}
