import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { applyEdits, leaves } from "@/server/admin/sections";
import { sectionDirty, sectionEditorFields, sectionEditorValues } from "./section-editor-model";
import { blockPaths, editJoined, joinedErrors, joinedKey, joinedPaths, readJoined, sectionEditorLayout, storedValues } from "./section-editor-layout";

const reference = JSON.parse(fs.readFileSync("scripts/seed/reference-content.json", "utf8"));
const types = ["hero", "creds", "about", "philosophy", "difference", "shot", "index", "compare", "quiz", "process", "results", "clinics", "journal", "faq", "closing", "footer"];

describe("purpose-built homepage content adapters", () => {
  it.each(types)("accounts for every editable value of %s exactly once and round trips existing content", (type) => {
    const source = structuredClone(reference.sections[type]);
    source.internalMetadata = { label: "Keep this unknown content", enabled: true };
    const fields = sectionEditorFields(leaves(source));
    const values = sectionEditorValues(fields);
    const blocks = sectionEditorLayout(type, fields);
    const paths = blocks.flatMap((block) => block.kind === "joined" ? fields.filter((field) => new RegExp(`^${block.root}\\.\\d+$`).test(field.path)).map((field) => field.path) : blockPaths(block));
    expect(paths.length).toBe(new Set(paths).size);
    expect([...paths].sort()).toEqual(fields.map((field) => field.path).sort());
    let current = { ...values };
    for (const block of blocks) if (block.kind === "joined") for (const lang of ["ar", "en", "shared"]) {
      if (!joinedPaths(values, block.root, lang).length) continue;
      const result = editJoined(current, block.root, lang, readJoined(current, block.root, lang));
      expect(result.valid).toBe(true);
      current = { ...current, ...result.edits };
    }
    expect(sectionDirty(current, values)).toBe(false);
    expect(joinedErrors(current)).toEqual([]);
    expect(applyEdits(source, storedValues(current))).toEqual({ ok: true, content: source });
  });

  it("edits a combined headline without changing emphasis, the other language, media or unknown values", () => {
    const source = { ...structuredClone(reference.sections.hero), imageId: "01a13586-7d1b-7a80-9157-59a81c32a039", unknown: { enabled: true } };
    const fields = sectionEditorFields(leaves(source)), baseline = sectionEditorValues(fields);
    const result = editJoined(baseline, "lines", "en", "A clearer headline\nWith the existing emphasis");
    const edited = { ...baseline, ...result.edits };
    expect(sectionDirty(edited, baseline)).toBe(true);
    expect(Object.keys(storedValues(edited)).some((key) => key.startsWith("@"))).toBe(false);
    const saved = applyEdits(source, storedValues(edited));
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const content = saved.content as typeof source;
    expect(content.lines.map((line: { ar: string }) => line.ar)).toEqual(source.lines.map((line: { ar: string }) => line.ar));
    expect(content.lines.map((line: { strong: boolean }) => line.strong)).toEqual(source.lines.map((line: { strong: boolean }) => line.strong));
    expect(content.imageId).toBe(source.imageId);
    expect(content.unknown).toEqual(source.unknown);
  });

  it("retains invalid text as an unsaved UI draft without changing stored items or accepting it for save", () => {
    const baseline = { "oldItems.0.en": "First point", "oldItems.1.en": "Second point" };
    const result = editJoined(baseline, "oldItems", "en", "A new single point");
    const draft = { ...baseline, ...result.edits };
    expect(result.valid).toBe(false);
    expect(storedValues(draft)).toEqual(baseline);
    expect(readJoined(draft, "oldItems", "en")).toBe("A new single point");
    expect(sectionDirty(draft, baseline)).toBe(true);
    expect(joinedErrors(draft)).toEqual([{ key: joinedKey("oldItems", "en"), root: "oldItems", language: "en", expected: 2 }]);
    const corrected = { ...draft, ...editJoined(draft, "oldItems", "en", "New first point\nNew second point").edits };
    expect(joinedErrors(corrected)).toEqual([]);
    expect(storedValues(corrected)).toEqual({ "oldItems.0.en": "New first point", "oldItems.1.en": "New second point" });
  });

  it("groups clinic facts and care principles as named entries rather than exposing numbered fields", () => {
    for (const [type, root] of [["creds", "items"], ["about", "principles"]]) {
      const fields = sectionEditorFields(leaves(reference.sections[type!]));
      const collection = sectionEditorLayout(type!, fields).find((block) => block.kind === "collection" && block.root === root);
      expect(collection?.kind).toBe("collection");
      if (collection?.kind === "collection") expect(collection.entries.every((entry) => fields.some((field) => field.path === entry.titlePath))).toBe(true);
    }
  });
});
