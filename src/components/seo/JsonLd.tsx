import { serializeGraph } from "@/lib/seo/jsonld";

/** JSON-LD graph (plan 4.2). Rendered after <main> so the page DOM keeps the reference structure. */
export function JsonLd({ nodes }: { nodes: Record<string, unknown>[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeGraph(nodes) }} />;
}
