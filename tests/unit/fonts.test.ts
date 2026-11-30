// Plan 12 Phase 1: self-hosted fonts exist, are WOFF2, and cover what the reference needs.
import { describe, expect, it } from "vitest";
import fs from "node:fs";

/** Table tags from a WOFF2 table directory (known-tag index or explicit tag). */
function woff2Tables(file: string): string[] {
  const buf = fs.readFileSync(file);
  expect(buf.subarray(0, 4).toString("latin1")).toBe("wOF2");
  const KNOWN = ["cmap","head","hhea","hmtx","maxp","name","OS/2","post","cvt ","fpgm","glyf","loca","prep","CFF ","VORG","EBDT","EBLC","gasp","hdmx","kern","LTSH","PCLT","VDMX","vhea","vmtx","BASE","GDEF","GPOS","GSUB","EBSC","JSTF","MATH","CBDT","CBLC","COLR","CPAL","SVG ","sbix","acnt","avar","bdat","bloc","bsln","cvar","fdsc","feat","fmtx","fvar","gvar","hsty","just","lcar","mort","morx","opbd","prop","trak","Zapf","Silf","Glat","Gloc","Feat","Sill"];
  const numTables = buf.readUInt16BE(12);
  const tags: string[] = [];
  let off = 48;
  const readBase128 = () => { let v = 0; for (let i = 0; i < 5; i++) { const b = buf[off++]!; v = (v << 7) | (b & 0x7f); if (!(b & 0x80)) break; } return v; };
  for (let i = 0; i < numTables; i++) {
    const flags = buf[off++]!;
    const idx = flags & 0x3f;
    let tag: string;
    if (idx === 63) { tag = buf.subarray(off, off + 4).toString("latin1"); off += 4; } else tag = KNOWN[idx]!;
    tags.push(tag);
    readBase128();
    const transform = (flags >> 6) & 3;
    if ((tag === "glyf" || tag === "loca") ? transform === 0 : transform !== 0) readBase128();
  }
  return tags;
}

describe("self-hosted fonts", () => {
  it("Norsal is split into WOFF2 subsets that keep the variation and layout tables (Phase 8)", () => {
    for (const name of ["latin", "arabic", "ext"]) {
      const tags = woff2Tables(`public/fonts/NorsalGX-${name}.woff2`);
      expect(tags).toEqual(expect.arrayContaining(["fvar", "gvar", "cmap", "GSUB", "GPOS"]));
    }
  });
  it("site.css declares each Norsal subset once, with the unicode-range the font script printed", () => {
    const css = fs.readFileSync("src/styles/site.css", "utf8");
    const faces = [...css.matchAll(/@font-face \{ font-family: "Norsal"; src: url\("\/fonts\/NorsalGX-(\w+)\.woff2"\)[^}]*unicode-range: ([^;]+);/g)];
    expect(faces.map((f) => f[1]).sort()).toEqual(["arabic", "ext", "latin"]);
    const covers = (range: string, cp: number) => range.split(", ").some((r) => { const [lo, hi] = r.slice(2).split("-"); return cp >= parseInt(lo!, 16) && cp <= parseInt(hi ?? lo!, 16); });
    const range = Object.fromEntries(faces.map((f) => [f[1], f[2]!]));
    expect(covers(range.latin!, 0x41) && covers(range.latin!, 0x2014)).toBe(true);
    expect(covers(range.arabic!, 0x0647) && covers(range.arabic!, 0x0661)).toBe(true);
    expect(covers(range.arabic!, 0x41) || covers(range.ext!, 0x41) || covers(range.latin!, 0x0647)).toBe(false);
  });
  it("the Phosphor subset contains exactly the icons used by the reference", () => {
    const used = [...new Set([...fs.readFileSync("reference/atelier.html", "utf8").matchAll(/\bph-([a-z0-9-]+)/g)].map((m) => m[1]))].filter((n) => n !== "light").sort();
    const css = fs.readFileSync("src/styles/vendor/phosphor-light.css", "utf8");
    const subset = [...css.matchAll(/\.ph-light\.ph-([a-z0-9-]+):before/g)].map((m) => m[1]).sort();
    expect(subset).toEqual(used);
    woff2Tables("public/fonts/Phosphor-Light.subset.woff2");
  });
  it("every Readex Pro file referenced by its CSS exists locally", () => {
    const css = fs.readFileSync("src/styles/vendor/readex-pro.css", "utf8");
    const urls = [...css.matchAll(/url\((\/fonts\/readex\/[^)]+)\)/g)].map((m) => m[1]!);
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) expect(fs.existsSync(`public${u}`)).toBe(true);
    expect(css).not.toMatch(/https?:\/\//);
  });
});
