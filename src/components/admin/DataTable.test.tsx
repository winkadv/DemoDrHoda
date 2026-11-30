// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DataTable, type TableRow } from "./DataTable";

afterEach(cleanup);
const rows: TableRow[] = [
  { id: "b", search: "Basma", status: "draft", cells: ["Basma"], sort: ["Basma"] },
  { id: "a", search: "Amal", status: "published", cells: ["Amal"], sort: ["Amal"] },
  { id: "c", search: "Archived record", status: "archived", archived: true, cells: ["Archived record"], sort: ["Archived record"] },
];

describe("admin record discovery", () => {
  it("keeps archived records out of daily work while allowing explicit archive discovery", () => {
    render(<DataTable locale="en" columns={["Name"]} rows={rows} filters={[{ value: "archived", label: "Archived" }]} />);
    expect(screen.queryByText("Archived record")).toBeNull();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "archived" } });
    expect(screen.getByText("Archived record")).toBeTruthy();
    expect(screen.queryByText("Basma")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByText("Basma")).toBeTruthy();
    expect(screen.queryByText("Archived record")).toBeNull();
  });

  it("searches all records across pages and resets pagination when sorting or searching", () => {
    render(<DataTable locale="en" columns={["Name"]} rows={rows} pageSize={1} />);
    expect(screen.getByText("Basma")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("Amal")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Name/ }));
    expect(screen.getByRole("columnheader").getAttribute("aria-sort")).toBe("ascending");
    expect(screen.getByText("Page 1 of 2")).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Basma" } });
    expect(screen.getByText("Basma")).toBeTruthy();
    expect(screen.queryByText("Amal")).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "not present" } });
    expect(screen.getByText("No records to show")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByText("Amal")).toBeTruthy();
  });
});
