import { describe, expect, it } from "vitest";
import { offsetFor, pageCount, parsePageParam } from "./pagination";

describe("pagination (plan 8.10)", () => {
  it("page 1 is the base URL; /page/1 redirects there", () => {
    expect(parsePageParam(undefined)).toEqual({ kind: "ok", page: 1 });
    expect(parsePageParam("1")).toEqual({ kind: "redirect-first" });
  });
  it.each(["abc", "0", "-2", "1.5", "2a", ""])("%j is not found", (raw) => {
    expect(parsePageParam(raw)).toEqual({ kind: "not-found" });
  });
  it("parses valid pages", () => {
    expect(parsePageParam("2")).toEqual({ kind: "ok", page: 2 });
  });
  it("counts pages and offsets", () => {
    expect(pageCount(0)).toBe(1);
    expect(pageCount(12)).toBe(1);
    expect(pageCount(13)).toBe(2);
    expect(pageCount(30)).toBe(3);
    expect(offsetFor(1)).toBe(0);
    expect(offsetFor(3)).toBe(24);
  });
});
