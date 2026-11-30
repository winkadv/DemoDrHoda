import { ResultsList, resultsMetadata } from "@/components/templates/ResultsList";
import { localeFrom } from "@/server/content/page";

export const revalidate = 86400;
type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  return resultsMetadata(await localeFrom(params));
}

export default async function ResultsPage({ params }: Props) {
  return <ResultsList locale={await localeFrom(params)} />;
}
