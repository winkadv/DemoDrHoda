import { describe, expect, it } from "vitest";
import { applyEdits, leaves } from "@/server/admin/sections";
import { sectionDirty, sectionEditorFields, sectionEditorValues, sectionFieldGroup } from "./section-editor-model";

describe("section editor data preservation", () => {
  it("pairs language fields with formatting metadata and round trips every existing value", () => {
    const content = { lines: [{ ar: "Arabic", en: "English", strong: false }, { ar: "Second", en: "Second", strong: true }], intro: { ar: "Intro AR", en: "Intro EN" }, imageId: "01a13586-7d1b-7a80-9157-59a81c32a039", sort: 3 };
    const fields = sectionEditorFields(leaves(content));
    expect(fields.filter((f) => f.kind === "localized").map((f) => f.path)).toEqual(["lines.0", "lines.1", "intro"]);
    const values = sectionEditorValues(fields);
    expect(values["lines.0.strong"]).toBe("false");
    expect(applyEdits(content, values)).toEqual({ ok: true, content });
    expect(sectionDirty({ ...values, "intro.en": "Changed" }, values)).toBe(true);
    expect(sectionDirty(values, values)).toBe(false);
  });
  it("separates image descriptions and technical flags from main content", () => {
    expect(sectionFieldGroup({ kind: "localized", path: "imageAlt", ar: "A", en: "B" })).toBe("images");
    expect(sectionFieldGroup({ kind: "flag", path: "lines.1.strong", value: true })).toBe("advanced");
    expect(sectionFieldGroup({ kind: "text", path: "explore.0.anchor", value: "#c1-about" })).toBe("advanced");
    expect(sectionFieldGroup({ kind: "localized", path: "intro", ar: "A", en: "B" })).toBe("content");
  });
});
