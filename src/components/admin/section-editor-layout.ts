import type { EditorField, SectionValues } from "./section-editor-model";

export type SectionBlock =
  | { kind: "fields"; key: string; title?: string; paths: string[]; collapsed?: boolean }
  | { kind: "joined"; key: string; title: string; root: string; mode: "headline" | "list" }
  | { kind: "collection"; key: string; title: string; root: string; entries: { key: string; titlePath: string; fields: string[] }[] }
  | { kind: "image"; key: string; title: string; paths: string[] };

/** Presentation only: every node refers to existing paths; nothing creates, removes or reorders stored items. */
export function sectionEditorLayout(type: string, fields: EditorField[]): SectionBlock[] {
  const blocks: SectionBlock[] = [];
  const available = new Set(fields.map((field) => field.path));
  const claimed = new Set<string>();
  const take = (paths: string[]) => paths.filter((path) => available.has(path) && !claimed.has(path)).map((path) => { claimed.add(path); return path; });
  const group = (key: string, paths: string[], title?: string, collapsed = false) => {
    const present = take(paths);
    if (present.length) blocks.push({ kind: "fields", key, paths: present, title, collapsed });
  };
  const joined = (root: string, title: string, mode: "headline" | "list" = "list") => {
    const paths = take(fields.filter((field) => new RegExp(`^${root}\\.\\d+$`).test(field.path) && ["localized", "text"].includes(field.kind)).map((field) => field.path));
    if (paths.length) blocks.push({ kind: "joined", key: root, title, root, mode });
  };
  const collection = (root: string, title: string, label: string) => {
    const children = fields.filter((field) => field.path.startsWith(`${root}.`) && !claimed.has(field.path));
    const entries = [...new Set(children.map((field) => field.path.split(".")[1]).filter((part) => /^\d+$/.test(part ?? "")))].sort((a, b) => Number(a) - Number(b)).map((index) => {
      const key = `${root}.${index}`;
      return { key, titlePath: `${key}.${label}`, fields: take(children.filter((field) => field.path.startsWith(`${key}.`)).map((field) => field.path)) };
    });
    if (entries.length) blocks.push({ kind: "collection", key: root, title, root, entries });
  };
  const image = (key: string, title: string, paths: string[]) => {
    const present = take(paths);
    if (present.length) blocks.push({ kind: "image", key, title, paths: present });
  };

  switch (type) {
    case "hero":
      group("intro", ["eyebrow"]); joined("lines", "headline", "headline"); group("description", ["sub"]);
      group("buttons", ["book", "discover"], "buttons", true); image("photo", "mainImage", ["imageId", "imageAlt"]); image("brand", "brandImage", ["markImageId"]); break;
    case "creds":
      group("intro", ["label"]); collection("items", "facts", "k"); break;
    case "about":
      group("intro", ["h2", "lead", "body"]); collection("principles", "principles", "title");
      group("signature", ["signName", "signTitle"], "signature", true); image("portrait", "portrait", ["portraitId", "portraitAlt"]); image("signatureImage", "brandImage", ["signImageId"]); break;
    case "philosophy": group("quote", ["quote", "cite"]); break;
    case "difference":
      group("intro", ["h2"]); group("previous", ["oldTitle"], "previous"); joined("oldItems", "previousPoints"); group("current", ["newTitle"], "current"); joined("newItems", "currentPoints"); break;
    case "shot": group("intro", ["label"]); joined("titleLines", "headline", "headline"); group("description", ["lead"]); image("photo", "mainImage", ["imageId", "imageAlt"]); break;
    case "index": group("intro", ["h2", "note"]); break;
    case "compare":
      group("intro", ["h2", "foot"]); joined("headers", "columnHeadings"); group("labels", ["coreBadge"], "labels", true); group("buttons", ["quizLink"], "buttons", true); break;
    case "quiz": group("intro", ["h2", "intro"]); image("brand", "brandImage", ["markImageId"]); break;
    case "process": group("intro", ["h2", "intro"]); group("buttons", ["book"], "buttons", true); break;
    case "results":
      group("intro", ["h2", "caption"]); group("before", ["before.label", "before.note"], "before", true); group("after", ["after.label", "after.note"], "after", true);
      group("buttons", ["allLink"], "buttons", true); group("accessibility", ["sliderLabel"], "accessibility", true); break;
    case "clinics": case "faq": group("intro", ["h2"]); break;
    case "journal":
      group("intro", ["h2"]); group("buttons", ["allLink", "readArticle"], "buttons", true); group("filters", ["filterLabel", "allTab", "empty"], "filterMessages", true); break;
    case "closing":
      group("quote", ["quote"]); group("signature", ["name", "title"], "signature", true); group("buttons", ["book", "whatsapp"], "buttons", true); image("portrait", "portrait", ["faceImageId", "faceAlt"]); break;
    case "footer":
      group("intro", ["brandText"]); image("logo", "brandImage", ["logoId", "logoAlt"]); group("contact", ["whatsapp", "call", ...fields.filter((f) => f.path.startsWith("clinicDays.")).map((f) => f.path)], "contact", true);
      joined("columns", "footerColumns"); collection("explore", "navigation", "label");
      group("newsletter", ["newsletter.title", "newsletter.text", "newsletter.emailLabel", "newsletter.placeholder", "newsletter.subscribe"], "newsletter", true);
      joined("socials", "socialLabels"); group("legal", ["disclaimer.label", "disclaimer.text", "copyright", "privacy"], "legal", true); break;
  }
  const remaining = fields.filter((field) => !claimed.has(field.path));
  // Unknown fields remain editable, grouped by purpose, rather than being dropped by a partial schema.
  for (const field of remaining.filter((field) => field.kind === "media")) image(field.path, "mainImage", [field.path]);
  group("other", remaining.filter((field) => field.kind !== "flag" && !/anchor$/.test(field.path)).map((field) => field.path), "other", true);
  group("formatting", remaining.filter((field) => field.kind === "flag" || /anchor$/.test(field.path)).map((field) => field.path), "formatting", true);
  return blocks;
}

export function blockPaths(block: SectionBlock): string[] {
  if (block.kind === "collection") return block.entries.flatMap((entry) => entry.fields);
  return block.kind === "joined" ? [] : block.paths;
}

export const joinedKey = (root: string, language: string) => `@joined:${root}:${language}`;
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export function joinedPaths(values: SectionValues, root: string, language: string) {
  const localized = new RegExp(`^${escapeRegex(root)}\\.(\\d+)\\.${language}$`);
  const plain = new RegExp(`^${escapeRegex(root)}\\.(\\d+)$`);
  return Object.keys(values).filter((key) => localized.test(key) || plain.test(key)).sort((a, b) => Number(a.match(localized)?.[1] ?? a.match(plain)?.[1]) - Number(b.match(localized)?.[1] ?? b.match(plain)?.[1]));
}
export function readJoined(values: SectionValues, root: string, language: string) {
  return values[joinedKey(root, language)] ?? joinedPaths(values, root, language).map((path) => values[path]).join("\n");
}
export function editJoined(values: SectionValues, root: string, language: string, text: string) {
  const key = joinedKey(root, language), paths = joinedPaths(values, root, language);
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const valid = lines.length === paths.length && lines.every((line) => line.length <= 4000);
  return { valid, expected: paths.length, edits: { [key]: text, ...(valid ? Object.fromEntries(paths.map((path, i) => [path, lines[i]!])) : {}) } };
}

/** UI drafts never reach the save action, even when a combined field is currently invalid. */
export function storedValues(values: SectionValues): SectionValues {
  return Object.fromEntries(Object.entries(values).filter(([path]) => !path.startsWith("@joined:")));
}
export function joinedErrors(values: SectionValues) {
  return Object.entries(values).filter(([key]) => key.startsWith("@joined:")).flatMap(([key, text]) => {
    const [, root = "", language = ""] = key.split(":");
    const result = editJoined(values, root, language, text);
    return result.valid ? [] : [{ key, root, language, expected: result.expected }];
  });
}
