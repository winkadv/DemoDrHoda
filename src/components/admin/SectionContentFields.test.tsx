// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SectionContentFields } from "./SectionContentFields";
import type { EditorField, SectionValues } from "./section-editor-model";
import { sectionEditorValues } from "./section-editor-model";
import { joinedKey } from "./section-editor-layout";

afterEach(cleanup);
const fixture = { name: "Specialty", description: "Nutrition care", root: "Clinic fact", headline: "Main headline", error: "Keep exactly 2 lines" };
const facts: EditorField[] = [{ kind: "localized", path: "items.0.k", en: fixture.name, ar: "التخصص" }, { kind: "localized", path: "items.0.v", en: fixture.description, ar: "التغذية" }];

function Harness({ fields, type, initial }: { fields: EditorField[]; type: string; initial?: SectionValues }) {
  const [values, setValues] = useState(initial ?? sectionEditorValues(fields));
  return <SectionContentFields sectionId="test" type={type} fields={fields} values={values} language="en" locale="en" onValues={(edits) => setValues((before) => ({ ...before, ...edits }))} renderField={(field, label) => {
    const key = field.kind === "localized" ? `${field.path}.en` : field.path;
    return <label key={field.path}>{label}{field.kind === "flag" ? <input type="checkbox" checked={values[key] === "true"} onChange={(event) => setValues((before) => ({ ...before, [key]: String(event.target.checked) }))} /> : <input value={values[key] ?? ""} onChange={(event) => setValues((before) => ({ ...before, [key]: event.target.value }))} />}</label>;
  }} />;
}

describe("human-facing homepage controls", () => {
  it("presents a fact by its current name and pairs its name and description", () => {
    render(<Harness fields={facts} type="creds" />);
    const summary = screen.getByText(fixture.name).closest("summary")!;
    expect(summary.textContent).toContain(fixture.description);
    expect(summary.textContent).not.toMatch(/Item\s*1|Label|Value/);
    const details = summary.closest("details")!;
    fireEvent.click(summary);
    details.open = true;
    expect(screen.getByLabelText("Fact name")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Fact name"), { target: { value: "Care specialty" } });
    expect(summary.textContent).toContain("Care specialty");
  });

  it("shows one headline control and keeps invalid edits visible with an inline explanation", () => {
    const fields: EditorField[] = [{ kind: "localized", path: "lines.0", en: "First line", ar: "الأول" }, { kind: "localized", path: "lines.1", en: "Second line", ar: "الثاني" }, { kind: "flag", path: "lines.1.strong", value: true }];
    render(<Harness fields={fields} type="hero" />);
    const headline = screen.getByLabelText(fixture.headline);
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    fireEvent.change(headline, { target: { value: "Only one line" } });
    expect((headline as HTMLTextAreaElement).value).toBe("Only one line");
    expect(headline.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toContain(fixture.error);
    fireEvent.change(headline, { target: { value: "A new first line\nA new second line" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("restores an unfinished combined edit from the parent draft after changing views", () => {
    const fields: EditorField[] = [{ kind: "localized", path: "lines.0", en: "First", ar: "الأول" }, { kind: "localized", path: "lines.1", en: "Second", ar: "الثاني" }];
    render(<Harness fields={fields} type="hero" initial={{ ...sectionEditorValues(fields), [joinedKey("lines", "en")]: "Unfinished" }} />);
    expect((screen.getByLabelText(fixture.headline) as HTMLTextAreaElement).value).toBe("Unfinished");
    expect(screen.getByRole("alert")).toBeTruthy();
  });
});
