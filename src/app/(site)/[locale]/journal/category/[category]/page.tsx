import { JournalList, journalMetadata } from "@/components/templates/JournalList";
import { localeFrom } from "@/server/content/page";

export const revalidate = 86400;
export function generateStaticParams() { return []; }
type Props = { params: Promise<{ locale: string; category: string }> };

export async function generateMetadata({ params }: Props) {
  return journalMetadata(await localeFrom(params), (await params).category);
}

export default async function CategoryPage({ params }: Props) {
  return <JournalList locale={await localeFrom(params)} categorySlug={(await params).category} />;
}
