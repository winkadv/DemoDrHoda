import { useId, type ReactNode } from "react";
import type { AdminLocale } from "@/i18n/admin";
import { sectionFieldLabel } from "@/i18n/admin/fields";
import { sectionCopy } from "./section-editor-copy";
import { editJoined, joinedKey, joinedPaths, readJoined, sectionEditorLayout } from "./section-editor-layout";
import type { EditorField, SectionValues } from "./section-editor-model";
import { ui } from "./ui";

/** Each section has a deliberate layout. The renderer only edits existing paths. */
export function SectionContentFields({ sectionId, type, fields, values, language, locale, onValues, renderField }: {
  sectionId: string; type: string; fields: EditorField[]; values: SectionValues; language: AdminLocale; locale: AdminLocale;
  onValues: (edits: SectionValues) => void; renderField: (field: EditorField, label?: string) => ReactNode;
}) {
  const id = useId();
  const s = (key: string, vars?: Record<string, string | number>) => sectionCopy(key, locale, vars);
  const valueAt = (path: string) => {
    const field = fields.find((f) => f.path === path);
    return values[field?.kind === "localized" ? `${path}.${language}` : path] ?? "";
  };
  const fieldAt = (path: string) => fields.find((field) => field.path === path);
  const render = (path: string, override?: string) => {
    const field = fieldAt(path);
    return field ? renderField(field, override ?? editingFieldLabel(path, locale)) : null;
  };
  return <div className="cms-section-content">
    {sectionEditorLayout(type, fields).map((block) => {
      if (block.kind === "joined") {
        const plain = fields.find((field) => field.path.startsWith(`${block.root}.`))?.kind !== "localized";
        const lang = plain ? "shared" : language;
        const paths = joinedPaths(values, block.root, lang);
        const key = joinedKey(block.root, lang);
        const text = readJoined(values, block.root, lang);
        const invalid = key in values && !editJoined(values, block.root, lang, text).valid;
        const control = `section-${sectionId}-${key}`;
        return <section className={`cms-content-group cms-composed cms-${block.mode}`} key={block.key}>
          <label className={ui.label} htmlFor={control}>{s(block.title)}</label>
          <textarea id={control} className={ui.input} value={text} rows={Math.min(9, Math.max(3, paths.length + 1))} dir={plain ? undefined : language === "ar" ? "rtl" : "ltr"} lang={plain ? undefined : language}
            maxLength={Math.max(4000, paths.length * 4001)} aria-invalid={invalid || undefined} aria-describedby={`${control}-hint${invalid ? ` ${control}-error` : ""}`}
            onChange={(event) => onValues(editJoined(values, block.root, lang, event.target.value).edits)} />
          <p id={`${control}-hint`} className={ui.hint}>{s(block.mode === "headline" ? "headlineHint" : "listHint", { n: paths.length })}{plain && <span className="cms-shared-note">{s("shared")}</span>}</p>
          {invalid && <p id={`${control}-error`} role="alert" className="cms-field-error">{s("lineError", { n: paths.length })}</p>}
        </section>;
      }
      if (block.kind === "collection") return <section key={block.key} className="cms-content-group"><h3>{s(block.title)}</h3><div className="cms-entry-list">
        {block.entries.map((entry) => {
          const title = valueAt(entry.titlePath) || s(block.root === "items" ? "fact" : block.root === "principles" ? "principle" : "link");
          const description = entry.fields.find((path) => path.endsWith(".v") || path.endsWith(".text"));
          return <details className="cms-entry" key={entry.key}><summary><span><strong>{title}</strong>{description && <small>{valueAt(description)}</small>}</span><span className="cms-entry-chevron" aria-hidden="true" /></summary><div className={`cms-entry-fields${block.root === "items" ? " cms-fact-fields" : ""}`}>
            {entry.fields.map((path) => path.endsWith(".anchor") ? <details className="cms-link-destination" key={path}><summary>{s("destination")}</summary>{render(path, s("destination"))}</details> : render(path, s(path.endsWith(".k") ? "factName" : path.endsWith(".v") || path.endsWith(".text") ? "description" : block.root === "principles" ? "principleTitle" : "linkLabel")))}
          </div></details>;
        })}
      </div></section>;
      if (block.kind === "image") return <details className="cms-content-group cms-disclosure" key={block.key}><summary>{s(block.title)}</summary><div className="cms-group-fields">{block.paths.map((path) => render(path, fieldAt(path)?.kind === "media" ? s(block.title) : undefined))}</div></details>;
      const body = <div className="cms-group-fields">{block.paths.map((path) => {
        const field = fieldAt(path);
        const titlePath = path.replace(/\.strong$/, "");
        const text = field?.kind === "flag" ? valueAt(titlePath) : "";
        return render(path, field?.kind === "flag" ? `${s("emphasis")}${text ? `: ${text}` : ""}` : undefined);
      })}</div>;
      return block.collapsed ? <details className="cms-content-group cms-disclosure" key={block.key}><summary>{s(block.title ?? "other")}</summary>{body}</details>
        : <section className="cms-content-group" key={block.key}>{block.title && <h3 id={`${id}-${block.key}`}>{s(block.title)}</h3>}{body}</section>;
    })}
  </div>;
}

/** Context gives repeated fields their meaning; internal paths and array positions never become labels. */
export function editingFieldLabel(path: string, locale: AdminLocale) {
  const leaf = path.split(".").at(-1) ?? path;
  if (leaf === "anchor") return sectionCopy("destination", locale);
  if (leaf === "k") return sectionCopy("factName", locale);
  if (leaf === "v" || leaf === "text") return sectionCopy("description", locale);
  if (/Id$/.test(leaf)) return sectionCopy("mainImage", locale);
  if (path === "eyebrow") return locale === "ar" ? "اسم الطبيبة أو العيادة" : "Doctor or clinic name";
  if (path === "label") return locale === "ar" ? "اسم القسم" : "Section title";
  if (path === "sub") return locale === "ar" ? "المقدمة" : "Introduction";
  const last = /^\d+$/.test(leaf) ? path.split(".").at(-2) ?? leaf : leaf;
  return sectionFieldLabel(last, locale);
}
