import { JournalList, journalMetadata } from "@/components/templates/JournalList";
import { localeFrom } from "@/server/content/page";

export const revalidate = 86400;
export function generateStaticParams() { return []; }
type Props = { params: Promise<{ locale: string; category: string; n: string }> };

export async function generateMetadata({ params }: Props) {
  const p = await params;
  return journalMetadata(await localeFrom(params), p.category, p.n);
}

export default async function CategoryPageN({ params }: Props) {
  const p = await params;
  return <JournalList locale={await localeFrom(params)} categorySlug={p.category} rawPage={p.n} />;
}
