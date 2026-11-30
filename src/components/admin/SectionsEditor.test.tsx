// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { sectionAction } from "@/server/actions/admin/structure";
import { SectionsEditor, type SectionEditorRecord } from "./SectionsEditor";

vi.mock("@/server/actions/admin/structure", () => ({ sectionAction: vi.fn(async () => ({ ok: true })) }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const sections: SectionEditorRecord[] = [
  { id: "opening", type: "hero", fields: [{ kind: "localized", path: "title", ar: "العنوان", en: "Opening copy" }, { kind: "flag", path: "strong", value: true }], values: { "title.ar": "العنوان", "title.en": "Opening copy", strong: "true" } },
  { id: "about", type: "about", fields: [{ kind: "localized", path: "title", ar: "تعريف", en: "About copy" }], values: { "title.ar": "تعريف", "title.en": "About copy" } },
];

describe("focused homepage editing", () => {
  it("saves a combined headline through the real form contract without sending UI-only drafts", async () => {
    const headline: SectionEditorRecord = { id: "hero-combined", type: "hero", fields: [
      { kind: "localized", path: "lines.0", ar: "الأول", en: "First" },
      { kind: "localized", path: "lines.1", ar: "الثاني", en: "Second" },
      { kind: "flag", path: "lines.1.strong", value: true },
    ], values: { "lines.0.ar": "الأول", "lines.0.en": "First", "lines.1.ar": "الثاني", "lines.1.en": "Second", "lines.1.strong": "true" } };
    render(<SectionsEditor sections={[headline]} images={[]} locale="en" editable previewInitiallyOpen={false} />);
    fireEvent.change(screen.getByLabelText("Main headline"), { target: { value: "New first line\nNew second line" } });
    fireEvent.click(screen.getByRole("button", { name: "Save section" }));
    await waitFor(() => expect(sectionAction).toHaveBeenCalledOnce());
    const form = vi.mocked(sectionAction).mock.calls[0]![1];
    expect(form.get("f:lines.0.en")).toBe("New first line");
    expect(form.get("f:lines.1.en")).toBe("New second line");
    expect(form.get("f:lines.0.ar")).toBe("الأول");
    expect(form.get("f:lines.1.strong")).toBe("true");
    expect([...form.keys()].some((key) => key.includes("@joined"))).toBe(false);
  });

  it("blocks an invalid combined edit and returns to its language without losing it", async () => {
    const headline: SectionEditorRecord = { id: "hero-invalid", type: "hero", fields: [
      { kind: "localized", path: "lines.0", ar: "الأول", en: "First" },
      { kind: "localized", path: "lines.1", ar: "الثاني", en: "Second" },
    ], values: { "lines.0.ar": "الأول", "lines.0.en": "First", "lines.1.ar": "الثاني", "lines.1.en": "Second" } };
    render(<SectionsEditor sections={[headline]} images={[]} locale="en" editable previewInitiallyOpen={false} />);
    fireEvent.change(screen.getByLabelText("Main headline"), { target: { value: "Incomplete headline" } });
    fireEvent.click(screen.getByRole("tab", { name: "Arabic" }));
    fireEvent.click(screen.getByRole("button", { name: "Save section" }));
    expect(sectionAction).not.toHaveBeenCalled();
    expect(screen.getByRole("tab", { name: "English" }).getAttribute("aria-selected")).toBe("true");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Main headline")));
    expect((screen.getByLabelText("Main headline") as HTMLTextAreaElement).value).toBe("Incomplete headline");
  });

  it("retains unsaved edits across section and language switches", () => {
    render(<SectionsEditor sections={sections} images={[]} locale="en" editable />);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Draft English" } });
    fireEvent.click(screen.getByRole("tab", { name: "Arabic" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "مسودة" } });
    fireEvent.click(screen.getByRole("button", { name: "About" }));
    fireEvent.click(screen.getByRole("button", { name: "Opening" }));
    expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe("مسودة");
    fireEvent.click(screen.getByRole("tab", { name: "English" }));
    expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe("Draft English");
  });
  it("saves both languages and preserved flags through the existing action", async () => {
    render(<SectionsEditor sections={sections} images={[]} locale="en" editable />);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Updated copy" } });
    fireEvent.click(screen.getByRole("button", { name: "Save section" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Saved."));
    const form = vi.mocked(sectionAction).mock.calls[0]![1];
    expect(form.get("id")).toBe("opening");
    expect(form.get("f:title.ar")).toBe("العنوان");
    expect(form.get("f:title.en")).toBe("Updated copy");
    expect(form.get("f:strong")).toBe("true");
    expect((screen.getByRole("button", { name: "Save section" }) as HTMLButtonElement).disabled).toBe(true);
  });
  it("shows and hides a live preview of the edited section", () => {
    render(<SectionsEditor sections={sections} images={[]} locale="en" editable />);
    fireEvent.click(screen.getByRole("button", { name: "About" }));
    expect(document.querySelector("iframe")?.getAttribute("src")).toBe("/en#c1-about");
    fireEvent.click(screen.getByRole("button", { name: "Hide preview" }));
    expect(document.querySelector("iframe")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show preview" }));
    expect(document.querySelector("iframe")?.getAttribute("src")).toBe("/en#c1-about");
  });
  it("keeps read-only content browsable without save controls", () => {
    render(<SectionsEditor sections={sections} images={[]} locale="en" editable={false} />);
    expect(screen.queryByRole("button", { name: "Save section" })).toBeNull();
    expect(screen.getByLabelText("Title").matches(":disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "About" }));
    expect(screen.getByRole("heading", { name: "About" })).toBeTruthy();
  });
  it("reveals the language with an empty required field before saving", async () => {
    render(<SectionsEditor sections={sections} images={[]} locale="en" editable />);
    fireEvent.click(screen.getByRole("tab", { name: "Arabic" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("tab", { name: "English" }));
    fireEvent.click(screen.getByRole("button", { name: "Save section" }));
    expect(screen.getByRole("tab", { name: "Arabic" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("alert").textContent).toContain("Arabic");
    expect(sectionAction).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Title")));
  });
  it("flags sections with empty fields and moves between sections via the pager", () => {
    const drafts: SectionEditorRecord[] = [
      { id: "a", type: "hero", fields: [{ kind: "localized", path: "title", ar: "", en: "Filled" }], values: { "title.ar": "", "title.en": "Filled" } },
      { id: "b", type: "about", fields: [{ kind: "localized", path: "title", ar: "مكتمل", en: "Done" }], values: { "title.ar": "مكتمل", "title.en": "Done" } },
    ];
    render(<SectionsEditor sections={drafts} images={[]} locale="en" editable />);
    expect(screen.getByRole("button", { name: "Opening" }).textContent).toContain("Fields empty: 1");
    expect(screen.getByRole("button", { name: "About" }).textContent).not.toContain("Fields empty");
    expect((screen.getByRole("button", { name: "Previous section" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Next section" }));
    expect(screen.getByRole("heading", { name: "About" })).toBeTruthy();
    expect((screen.getByRole("button", { name: "Next section" }) as HTMLButtonElement).disabled).toBe(true);
  });
  it("saves and moves sections with keyboard shortcuts", async () => {
    render(<SectionsEditor sections={sections} images={[]} locale="en" editable />);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Draft from keyboard" } });
    fireEvent.keyDown(window, { key: "s", ctrlKey: true });
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Saved."));
    fireEvent.keyDown(window, { key: "ArrowDown", altKey: true });
    expect(screen.getByRole("heading", { name: "About" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "ArrowUp", altKey: true });
    expect(screen.getByRole("heading", { name: "Opening" })).toBeTruthy();
  });
});
