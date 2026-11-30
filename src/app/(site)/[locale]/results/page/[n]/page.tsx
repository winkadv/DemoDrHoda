import { ResultsList, resultsMetadata } from "@/components/templates/ResultsList";
import { localeFrom } from "@/server/content/page";

export const revalidate = 86400;
export function generateStaticParams() { return []; }
type Props = { params: Promise<{ locale: string; n: string }> };

export async function generateMetadata({ params }: Props) {
  return resultsMetadata(await localeFrom(params), (await params).n);
}

export default async function ResultsPageN({ params }: Props) {
  return <ResultsList locale={await localeFrom(params)} rawPage={(await params).n} />;
}
