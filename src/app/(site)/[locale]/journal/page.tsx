import { JournalList, journalMetadata } from "@/components/templates/JournalList";
import { localeFrom } from "@/server/content/page";

export const revalidate = 86400;
type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  return journalMetadata(await localeFrom(params));
}

export default async function JournalPage({ params }: Props) {
  return <JournalList locale={await localeFrom(params)} />;
}
