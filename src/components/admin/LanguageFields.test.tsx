// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LanguageFields } from "./LanguageFields";

afterEach(cleanup);
const fixture = { search: "Search", arabic: "Arabic fields", english: "English fields" };

describe("bilingual form preservation", () => {
  it("submits both languages while showing one and preserves edits across language changes", () => {
    const { container } = render(<form><LanguageFields locale="en" ar={<input name="ar.title" aria-label="Arabic title" defaultValue="العنوان" />} en={<input name="en.title" aria-label="English title" defaultValue="Title" />} /></form>);
    const english = screen.getByLabelText("English title");
    fireEvent.change(english, { target: { value: "Updated title" } });
    fireEvent.click(screen.getByRole("tab", { name: "العربية" }));
    expect(screen.getByRole("tabpanel").getAttribute("dir")).toBe("rtl");
    const data = new FormData(container.querySelector("form")!);
    expect(data.get("en.title")).toBe("Updated title");
    expect(data.get("ar.title")).toBe("العنوان");
    fireEvent.click(screen.getByRole("tab", { name: "English" }));
    expect((english as HTMLInputElement).value).toBe("Updated title");
  });

  it("reveals an invalid hidden language and opens its advanced settings", async () => {
    render(<LanguageFields locale="en" ar={<details><summary>{fixture.search}</summary><input aria-label="Required Arabic title" required /></details>} en={<input aria-label="English title" defaultValue="Title" />} />);
    const input = screen.getByLabelText("Required Arabic title");
    fireEvent.invalid(input);
    await waitFor(() => expect(screen.getByRole("tabpanel").getAttribute("dir")).toBe("rtl"));
    expect(input.closest("details")?.open).toBe(true);
  });

  it("supports keyboard navigation between language tabs", () => {
    render(<LanguageFields locale="en" ar={<p>{fixture.arabic}</p>} en={<p>{fixture.english}</p>} />);
    fireEvent.keyDown(screen.getByRole("tab", { name: "English" }), { key: "Home" });
    expect(screen.getByRole("tab", { name: "العربية" }).getAttribute("aria-selected")).toBe("true");
  });
});
