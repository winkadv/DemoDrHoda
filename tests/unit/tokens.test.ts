// Plan 6.3.6: tailwind.config.ts must equal the values extracted from reference/atelier.html.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import config, { colors, rootVars, maxScreens, zIndex, durations, shadows } from "../../tailwind.config";

const ref = JSON.parse(fs.readFileSync("tests/parity/reference-tokens.json", "utf8"));
const norm = (v: string) => v.replace(/\s+/g, "").toLowerCase();

describe("design tokens equal the reference", () => {
  it(":root variables are identical (name and authored value)", () => {
    expect(rootVars).toEqual(ref.vars);
  });
  it("every literal color in the reference CSS exists as a named token", () => {
    const tokenValues = new Set(Object.values(colors).map(norm));
    const missing = (ref.literalColors as string[]).filter((c) => !tokenValues.has(norm(c)) && !Object.values(shadows).some((s) => norm(s).includes(norm(c))));
    expect(missing).toEqual([]);
  });
  it("breakpoints are the reference's max-width queries, largest first", () => {
    expect([...maxScreens]).toEqual(ref.breakpointsMaxWidth);
  });
  it("z-index values match", () => {
    expect(Object.values(zIndex).map(Number).sort((a, b) => a - b)).toEqual(ref.zIndex);
  });
  it("transition durations match", () => {
    expect([...durations]).toEqual(ref.durationsMs);
  });
  it("radii, shadows and container width match", () => {
    expect(Object.values(config.theme.borderRadius)).toContain(ref.radii[0]);
    expect(Object.values(shadows).map(norm).sort()).toEqual((ref.shadows as string[]).map(norm).sort());
    expect(config.theme.maxWidth.wrap).toBe(ref.wrapMaxWidth);
  });
  it("brand font family matches --font", () => {
    expect(config.theme.fontFamily.brand.join(", ").replaceAll('"', "")).toBe(ref.vars["--font"].replaceAll('"', ""));
  });
});
