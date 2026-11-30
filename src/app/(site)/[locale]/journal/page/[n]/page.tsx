import { JournalList, journalMetadata } from "@/components/templates/JournalList";
import { localeFrom } from "@/server/content/page";

export const revalidate = 86400;
export function generateStaticParams() { return []; }
type Props = { params: Promise<{ locale: string; n: string }> };

export async function generateMetadata({ params }: Props) {
  return journalMetadata(await localeFrom(params), undefined, (await params).n);
}

export default async function JournalPageN({ params }: Props) {
  return <JournalList locale={await localeFrom(params)} rawPage={(await params).n} />;
}
