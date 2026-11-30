"use client";

import { memo, useCallback, useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { adminDict, adminT, type AdminKey, type AdminLocale } from "@/i18n/admin";
import { sectionAction } from "@/server/actions/admin/structure";
import { sectionDirty, sectionEmptyCount, type EditorField, type SectionValues } from "./section-editor-model";
import { SectionContentFields, editingFieldLabel } from "./SectionContentFields";
import { joinedErrors, joinedKey, sectionEditorLayout, storedValues } from "./section-editor-layout";
import { sectionCopy } from "./section-editor-copy";
import { Message, ui } from "./ui";

export type SectionEditorRecord = {
  id: string; type: string; fields: EditorField[]; values: SectionValues;
  related?: { href: string; label: string };
};
export type SectionEditorImage = { id: string; src: string; alt: { ar: string; en: string }; name: string };
const anchorTypes = new Set(["about", "shot", "index", "compare", "quiz", "process", "results", "clinics", "journal", "faq"]);

const reloadGlyph = "⟳";

const SectionText = memo(function SectionText({ id, path, label, value, long, number, dir, lang, shared, sharedLabel, onValue }: {
  id: string; path: string; label: string; value: string; long: boolean; number?: boolean;
  dir?: "rtl" | "ltr"; lang?: AdminLocale; shared: boolean; sharedLabel: string; onValue: (path: string, value: string) => void;
}) {
  return <div className="section-field">
    <label htmlFor={id} className={ui.label}>{label}</label>
    {long ? <textarea id={id} className={ui.input} value={value} onChange={(e) => onValue(path, e.target.value)} rows={Math.min(7, Math.max(3, Math.ceil(value.length / 100)))} maxLength={4000} dir={dir} lang={lang} />
      : <input id={id} className={ui.input} type={number ? "number" : "text"} value={value} onChange={(e) => onValue(path, e.target.value)} maxLength={4000} dir={dir} lang={lang} />}
    {shared && <span className="section-shared-hint">{sharedLabel}</span>}
  </div>;
});

const SectionRailItem = memo(function SectionRailItem({ sectionId, number, label, note, selected, empty, dotTitle, pending, onSelect }: {
  sectionId: string; number: string; label: string; note: string; selected: boolean; empty: boolean; dotTitle: string; pending: boolean; onSelect: (id: string) => void;
}) {
  return <button type="button" disabled={pending} className={`section-nav-item ${selected ? "is-selected" : ""}`} aria-label={label} aria-describedby={`section-note-${sectionId}`} aria-current={selected ? "true" : undefined} onClick={() => onSelect(sectionId)}>
    <span className="section-number">{number}</span>
    <span><strong>{label}</strong><small id={`section-note-${sectionId}`}>{note}</small></span>
    <span className={`section-dot${empty ? " is-warn" : ""}`} aria-hidden="true" title={dotTitle} />
  </button>;
});

/** The live-preview iframe is untouched while typing: only section switches, language tabs and saves remount it. */
const SectionPreview = memo(function SectionPreview({ language, sectionType, version, open, busy, reloadDisabled, bar, hint, reloadLabel, hideLabel, showLabel, onReload, onToggle }: {
  language: AdminLocale; sectionType: string; version: number; open: boolean; busy: boolean; reloadDisabled: boolean;
  bar: string; hint: string; reloadLabel: string; hideLabel: string; showLabel: string; onReload: () => void; onToggle: () => void;
}) {
  const src = `/${language}${anchorTypes.has(sectionType) ? `#c1-${sectionType}` : ""}`;
  return <aside className={`section-preview${open ? "" : " is-collapsed"}`} aria-label={bar}>
    <div className="section-preview-bar">
      <div className="section-preview-caption"><strong>{bar}</strong><span>{hint}</span></div>
      <div className="section-preview-tools">
        <button type="button" disabled={reloadDisabled} title={reloadLabel} aria-label={reloadLabel} onClick={onReload}>{reloadGlyph}</button>
        <button type="button" disabled={busy} aria-expanded={open} aria-controls="section-preview-frame" onClick={onToggle}>{open ? hideLabel : showLabel}</button>
      </div>
    </div>
    {open && <iframe id="section-preview-frame" key={`${language}-${sectionType}-${version}`} className="section-preview-frame" title={bar} src={src} sandbox="allow-scripts allow-same-origin allow-forms" loading="lazy" />}
  </aside>;
});

export function SectionsEditor({ sections, images, locale, editable, mediaHref, initialSection, previewInitiallyOpen = true }: {
  sections: SectionEditorRecord[]; images: SectionEditorImage[]; locale: AdminLocale;
  editable: boolean; mediaHref?: string; initialSection?: string; previewInitiallyOpen?: boolean;
}) {
  const t = adminT(locale);
  const [selected, setSelected] = useState(sections.find((s) => s.type === initialSection)?.id ?? sections[0]?.id ?? "");
  const [language, setLanguage] = useState<AdminLocale>(locale);
  const [query, setQuery] = useState("");
  const [previewOpen, setPreviewOpen] = useState(previewInitiallyOpen);
  const [previewKey, setPreviewKey] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, SectionValues>>({});
  const [saved, setSaved] = useState<Record<string, SectionValues>>({});
  const [messages, setMessages] = useState<Record<string, { kind: "ok" | "error"; text: string }>>({});
  const [pending, startTransition] = useTransition();
  const active = sections.find((s) => s.id === selected) ?? sections[0];
  const current = active ? drafts[active.id] ?? active.values : {};
  const baseline = active ? saved[active.id] ?? active.values : {};
  const dirty = sectionDirty(current, baseline);
  const dirtyCount = sections.filter((s) => sectionDirty(drafts[s.id] ?? s.values, saved[s.id] ?? s.values)).length;
  useEffect(() => {
    if (!dirtyCount) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirtyCount]);
  const title = (s: SectionEditorRecord) => t(`sections.type.${s.type}` as AdminKey);
  const excerpt = (s: SectionEditorRecord) => {
    const headline = s.fields.find((f) => /^(h2|title|quote|lead|sub|eyebrow|lines\.0|titleLines\.0)$/.test(f.path));
    return headline?.kind === "localized" ? headline[locale] : "";
  };
  const filtered = sections.filter((s) => `${title(s)} ${excerpt(s)}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const changeMany = (edits: SectionValues) => {
    if (!active) return;
    setDrafts((all) => ({ ...all, [active.id]: { ...(all[active.id] ?? active.values), ...edits } }));
    setMessages((all) => { const next = { ...all }; delete next[active.id]; return next; });
  };
  const change = (path: string, value: string) => changeMany({ [path]: value });
  const move = (delta: number) => {
    if (pending || !active) return;
    const index = sections.findIndex((s) => s.id === active.id);
    const next = sections[index + delta];
    if (next) setSelected(next.id);
  };
  const save = (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    if (!active || pending || !editable || !dirty) return;
    const id = active.id, snapshot = storedValues(current);
    const reveal = (controlId: string) => requestAnimationFrame(() => {
      const input = document.getElementById(controlId);
      let details = input?.closest("details");
      while (details) { details.open = true; details = details.parentElement?.closest("details") ?? null; }
      input?.focus();
    });
    const invalidJoined = joinedErrors(current)[0];
    if (invalidJoined) {
      if (invalidJoined.language === "ar" || invalidJoined.language === "en") setLanguage(invalidJoined.language);
      const block = sectionEditorLayout(active.type, active.fields).find((item) => item.kind === "joined" && item.root === invalidJoined.root);
      const label = block && "title" in block ? sectionCopy(block.title ?? "field", locale) : t("design.pageContent");
      setMessages((all) => ({ ...all, [id]: { kind: "error", text: `${label}: ${sectionCopy("lineError", locale, { n: invalidJoined.expected })}` } }));
      reveal(`section-${id}-${invalidJoined.key}`);
      return;
    }
    for (const field of active.fields) {
      const paths = field.kind === "localized" ? [`${field.path}.ar`, `${field.path}.en`] : field.kind === "text" ? [field.path] : [];
      const missing = paths.find((path) => baseline[path]?.trim() && !snapshot[path]?.trim());
      if (missing) {
        const lang = field.kind === "localized" ? missing.endsWith(".ar") ? "ar" : "en" : undefined;
        if (lang) setLanguage(lang);
        const group = sectionEditorLayout(active.type, active.fields).find((block) => block.kind === "joined" && field.path.startsWith(`${block.root}.`));
        const label = group && "title" in group ? sectionCopy(group.title ?? "field", locale) : editingFieldLabel(field.path, locale);
        setMessages((all) => ({ ...all, [id]: { kind: "error", text: `${t("content.error.required")} ${label}${lang ? ` (${t(`app.language.${lang}`)})` : ""}` } }));
        reveal(`section-${id}-${group?.kind === "joined" ? joinedKey(group.root, lang ?? "shared") : field.path}`);
        return;
      }
    }
    const form = new FormData();
    form.set("id", id);
    Object.entries(snapshot).forEach(([path, value]) => form.set(`f:${path}`, value));
    startTransition(async () => {
      try {
        const result = await sectionAction(null, form);
        if (result?.ok) {
          setSaved((all) => ({ ...all, [id]: snapshot }));
          setDrafts((all) => ({ ...all, [id]: snapshot }));
          setMessages((all) => ({ ...all, [id]: { kind: "ok", text: t("app.saved") } }));
          setPreviewKey((k) => k + 1);
        } else {
          const text = adminDict(locale)[`content.error.${result?.error}` as AdminKey] ?? t("app.error");
          setMessages((all) => ({ ...all, [id]: { kind: "error", text } }));
        }
      } catch {
        setMessages((all) => ({ ...all, [id]: { kind: "error", text: t("app.error") } }));
      }
    });
  };
  const saveRef = useRef(save);
  const moveRef = useRef(move);
  const changeRef = useRef(change);
  useEffect(() => { saveRef.current = save; moveRef.current = move; changeRef.current = change; });
  const onValue = useCallback((path: string, value: string) => changeRef.current(path, value), []);
  const onSelect = useCallback((id: string) => setSelected(id), []);
  const reloadPreview = useCallback(() => setPreviewKey((k) => k + 1), []);
  const togglePreview = useCallback(() => setPreviewOpen((p) => !p), []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "s") { event.preventDefault(); saveRef.current(); }
      else if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.key === "ArrowDown") { event.preventDefault(); moveRef.current(1); }
      else if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.key === "ArrowUp") { event.preventDefault(); moveRef.current(-1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const renderField = (field: EditorField, fieldLabel?: string) => {
    if (!active) return null;
    const name = field.kind === "localized" ? `${field.path}.${language}` : field.path;
    const value = current[name] ?? "";
    const label = fieldLabel ?? editingFieldLabel(field.path, locale);
    const id = `section-${active.id}-${field.path}`;
    if (field.kind === "flag") return <label key={field.path} className="section-flag" htmlFor={id}><input id={id} type="checkbox" checked={value === "true"} onChange={(e) => change(name, String(e.target.checked))} /><span>{label}</span></label>;
    if (field.kind === "media") {
      const image = images.find((m) => m.id === value);
      return <div key={field.path} className="section-image-field">
        <div className="section-image-preview">{image ? <img src={image.src} alt={image.alt[language] || image.name} loading="lazy" /> : <span>{t("editor.unavailableImage")}</span>}</div>
        <div><label htmlFor={id} className={ui.label}>{label}</label><select id={id} className={ui.input} value={value} onChange={(e) => change(name, e.target.value)}>
          {!image && <option value={value}>{t("editor.unavailableImage")}</option>}
          {images.map((m) => <option key={m.id} value={m.id}>{m.alt[language] || m.name}</option>)}
        </select><p className={ui.hint}>{image?.name}</p><span className={ui.hint}>{t("editor.shared")}</span></div>
      </div>;
    }
    const long = value.length > 110 || /body|quote|intro|sub|lead|caption|disclaimer|note|\.text$/i.test(field.path);
    return <SectionText key={field.path} id={id} path={name} label={label} value={value} long={long} number={field.kind === "number"}
      dir={field.kind === "localized" ? language === "ar" ? "rtl" : "ltr" : undefined} lang={field.kind === "localized" ? language : undefined}
      shared={field.kind !== "localized"} sharedLabel={t("editor.shared")} onValue={onValue} />;
  };
  if (!active) return <div className="admin-empty">{t("app.empty")}</div>;
  const position = sections.findIndex((s) => s.id === active.id) + 1;
  return <div className="sections-workspace">
    <aside className="sections-rail" aria-label={t("editor.structure")}>
      <label className="sections-mobile-picker"><span className={ui.label}>{t("editor.structure")}</span><select className={ui.input} value={active.id} disabled={pending} onChange={(event) => setSelected(event.target.value)}>{sections.map((section, index) => <option key={section.id} value={section.id}>{(index + 1).toLocaleString(locale === "ar" ? "ar-EG" : "en-GB")} / {title(section)}{sectionDirty(drafts[section.id] ?? section.values, saved[section.id] ?? section.values) ? ` · ${t("editor.unsaved")}` : ""}</option>)}</select></label>
      <div className="sections-rail-heading"><h2>{t("editor.structure")}</h2><span>{t("editor.sectionCount", { n: sections.length })}</span></div>
      <label className="sections-search"><span className="sr-only">{t("editor.find")}</span><input className={ui.input} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("editor.find")} /></label>
      <nav className="sections-list" aria-label={t("editor.structure")}>
        {filtered.map((section) => {
          const values = drafts[section.id] ?? section.values;
          const modified = sectionDirty(values, saved[section.id] ?? section.values);
          const empty = sectionEmptyCount(section.fields, values);
          const note = modified ? t("editor.unsaved") : empty ? t("editor.emptyFields", { n: empty }) : excerpt(section) || t("editor.complete");
          return <SectionRailItem key={section.id} sectionId={section.id}
            number={(sections.indexOf(section) + 1).toLocaleString(locale === "ar" ? "ar-EG" : "en-GB", { minimumIntegerDigits: 2 })}
            label={title(section)} note={note} selected={active.id === section.id} empty={empty > 0}
            dotTitle={empty ? t("editor.emptyFields", { n: empty }) : t("editor.complete")}
            pending={pending} onSelect={onSelect} />;
        })}
        {!filtered.length && <p className="sections-no-match">{t("editor.noSections")}</p>}
      </nav>
      <p className="sections-rail-note">{dirtyCount ? t("editor.unsavedCount", { n: dirtyCount }) : t("editor.switchHint")}{editable && <span className="section-keys-hint">{t("editor.keysHint")}</span>}</p>
    </aside>
    <section className="section-editor" aria-labelledby="section-editor-title">
      <div className="section-editor-heading"><div><p className="section-position">{t("editor.structure")} <span>{position.toLocaleString(locale === "ar" ? "ar-EG" : "en-GB")} / {sections.length.toLocaleString(locale === "ar" ? "ar-EG" : "en-GB")}</span></p><h2 id="section-editor-title">{title(active)}</h2><p>{t(`editor.about.${active.type}` as AdminKey)}</p></div>
        <div className="section-editor-tools">
          <div className="section-pager">
            <button type="button" disabled={pending || position <= 1} title={t("editor.prev")} aria-label={t("editor.prev")} onClick={() => move(-1)}>{locale === "ar" ? "›" : "‹"}</button>
            <button type="button" disabled={pending || position >= sections.length} title={t("editor.next")} aria-label={t("editor.next")} onClick={() => move(1)}>{locale === "ar" ? "‹" : "›"}</button>
          </div>
          <a className={ui.btnGhost} target="_blank" rel="noopener noreferrer" href={`/${language}${anchorTypes.has(active.type) ? `#c1-${active.type}` : ""}`}>{t("editor.preview")}<span className="admin-arrow" aria-hidden="true" /></a>
        </div>
      </div>
      <div className="section-language-bar"><div role="tablist" aria-label={t("editor.language")}>{(["ar", "en"] as const).map((lang) => <button key={lang} type="button" role="tab" id={`section-tab-${lang}`} aria-controls="section-content-panel" aria-selected={language === lang} tabIndex={language === lang ? 0 : -1} onKeyDown={(e) => { if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) { e.preventDefault(); const next = e.key === "Home" ? "ar" : e.key === "End" ? "en" : language === "ar" ? "en" : "ar"; setLanguage(next); document.getElementById(`section-tab-${next}`)?.focus(); } }} onClick={() => setLanguage(lang)}>{t(`app.language.${lang}`)}</button>)}</div><span className={dirty ? ui.badgeWarn : ui.badgeMuted}>{dirty ? t("editor.unsaved") : t("editor.upToDate")}</span></div>
      {active.related && <div className="section-related"><span>{t("editor.related")}</span><Link className={ui.link} href={active.related.href} target="_blank">{active.related.label}<span className="admin-arrow ms-2" aria-hidden="true" /></Link></div>}
      {/* Enter inside a single-line field must not submit: accidental saves re-sync the whole editor. */}
      <form onSubmit={save} onKeyDown={(event) => { if (event.key === "Enter" && !(event.target instanceof HTMLTextAreaElement)) event.preventDefault(); }} aria-busy={pending}>
        <div className="section-editor-main">
        <fieldset disabled={!editable || pending} id="section-content-panel" role="tabpanel" aria-labelledby={`section-tab-${language}`} className="section-editor-body" key={active.id}>
          <SectionContentFields sectionId={active.id} type={active.type} fields={active.fields} values={current} language={language} locale={locale} onValues={changeMany} renderField={renderField} />
          {mediaHref && active.fields.some((field) => field.kind === "media") && <p className="admin-hint cms-media-link"><Link href={mediaHref} target="_blank" className={ui.link}>{t("editor.mediaLibrary")}</Link></p>}
        </fieldset>
        <SectionPreview language={language} sectionType={active.type} version={previewKey} open={previewOpen}
          busy={pending} reloadDisabled={!previewOpen || pending}
          bar={t("editor.previewBar")} hint={t("editor.previewHint")} reloadLabel={t("editor.reloadPreview")}
          hideLabel={t("editor.hidePreview")} showLabel={t("editor.showPreview")} onReload={reloadPreview} onToggle={togglePreview} />
        </div>
        <div className="section-savebar"><div><strong>{!editable ? t("editor.readOnly") : pending ? t("ux.saving") : dirty ? t("editor.unsaved") : t("editor.upToDate")}</strong>{editable && <p>{t("editor.liveHint")}</p>}{!pending && messages[active.id] && <Message kind={messages[active.id]!.kind} text={messages[active.id]!.text} />}</div>
          {editable && <div className="section-save-actions">{dirty && <button type="button" className="admin-link" disabled={pending} onClick={() => { if (window.confirm(t("editor.resetConfirm"))) { setDrafts((all) => ({ ...all, [active.id]: { ...baseline } })); setMessages((all) => { const next = { ...all }; delete next[active.id]; return next; }); } }}>{t("editor.reset")}</button>}<button className={ui.btn} type="submit" disabled={!dirty || pending}>{pending ? t("ux.saving") : t("editor.save")}</button></div>}
        </div>
      </form>
    </section>
  </div>;
}
