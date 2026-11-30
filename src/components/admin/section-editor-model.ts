import type { Leaf } from "@/server/admin/sections";
import { readJoined, storedValues } from "./section-editor-layout";

export type EditorField = Leaf;
export type SectionValues = Record<string, string>;

/** Some localized objects also carry formatting flags. Pair their text without changing stored paths. */
export function sectionEditorFields(source: Leaf[]): EditorField[] {
  const consumed = new Set<string>();
  return source.flatMap((field): EditorField[] => {
    if (consumed.has(field.path)) return [];
    if (field.kind === "text" && /\.(ar|en)$/.test(field.path)) {
      const path = field.path.slice(0, -3);
      const ar = source.find((f) => f.path === `${path}.ar` && f.kind === "text");
      const en = source.find((f) => f.path === `${path}.en` && f.kind === "text");
      if (ar?.kind === "text" && en?.kind === "text") {
        consumed.add(ar.path); consumed.add(en.path);
        return [{ kind: "localized", path, ar: ar.value, en: en.value }];
      }
    }
    return [field];
  });
}

export function sectionEditorValues(fields: EditorField[]): SectionValues {
  return Object.fromEntries(fields.flatMap((f) => f.kind === "localized"
    ? [[`${f.path}.ar`, f.ar], [`${f.path}.en`, f.en]]
    : [[f.path, f.kind === "flag" ? f.value ? "true" : "false" : String(f.value)]]));
}

export function sectionFieldGroup(field: EditorField): "content" | "images" | "advanced" {
  if (field.kind === "media" || /(?:image|portrait|face|logo)Alt$/i.test(field.path)) return "images";
  if (field.kind === "flag" || /anchor$|sliderLabel$|filterLabel$|logoAlt$/i.test(field.path)) return "advanced";
  return "content";
}

export function sectionDirty(values: SectionValues, saved: SectionValues) {
  return Object.keys(saved).some((key) => values[key] !== saved[key]) || Object.entries(values).some(([key, value]) => {
    if (!key.startsWith("@joined:")) return false;
    const [, root = "", language = ""] = key.split(":");
    return value !== readJoined(storedValues(saved), root, language);
  });
}

/** Empty text fields a writer should still fill; flags, numbers and media choices are skipped. */
export function sectionEmptyCount(fields: EditorField[], values: SectionValues) {
  return fields.reduce((total, field) => {
    const paths = field.kind === "localized" ? [`${field.path}.ar`, `${field.path}.en`] : field.kind === "text" ? [field.path] : [];
    return total + paths.filter((path) => !values[path]?.trim()).length;
  }, 0);
}
