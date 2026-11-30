// Plan 6.3.6: the compiled public stylesheet behaves as the parity rules require.
import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

let css = "";
const PROBE_CLASSES = "text-[15px] max-1180:hidden max-860:block max-480:flex max-860:[&_li]:gap-[6px] max-480:[&_li]:gap-[2px] hover:opacity-100 ar:leading-[1.3] inset-0 p-4 rtl:[transform:scaleX(-1)]";

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tw-probe-"));
  const probe = path.join(dir, "probe.tsx");
  fs.writeFileSync(probe, `export const x = <div className="${PROBE_CLASSES}" />;`);
  const source = fs.readFileSync("src/styles/site.css", "utf8") + `\n@source "${probe.replaceAll("\\", "/")}";\n`;
  const result = await postcss([tailwind({ base: process.cwd() })]).process(source, { from: path.resolve("src/styles/site.css") });
  css = result.css;
}, 60_000);

/** Media blocks in output order: width, the first selector inside, and all selectors. */
function mediaBlocks(): { width: number; selector: string; selectors: string[] }[] {
  const root = postcss.parse(css);
  const out: { width: number; selector: string; selectors: string[] }[] = [];
  root.walkAtRules("media", (rule) => {
    const m = rule.params.match(/^\(max-width: (\d+)px\)$/);
    if (!m) return;
    const selectors: string[] = [];
    rule.walkRules((r) => { selectors.push(r.selector); });
    out.push({ width: Number(m[1]), selector: selectors[0] ?? "", selectors });
  });
  return out;
}

describe("compiled site.css", () => {
  it("contains no Tailwind preflight", () => {
    expect(css).not.toMatch(/html,\s*:host\s*\{[^}]*line-height:\s*1\.5/);
    expect(css).not.toMatch(/\*,\s*::after,\s*::before[^{]*\{[^}]*border:\s*0 solid/);
  });

  it("max-* variants compile to inclusive max-width queries", () => {
    const block = mediaBlocks().find((b) => b.selectors.some((x) => x.startsWith(".max-860\\:block")));
    expect(block?.width).toBe(860);
  });

  it("within one variant group, max-* blocks are ordered largest first (plan 6.3.4)", () => {
    // Tailwind groups rules by their non-media variant chain (e.g. plain, [&_li]); inside a group
    // the narrower query must come later so it wins, as in the reference's cascade.
    const groups = new Map<string, number[]>();
    for (const { width, selector } of mediaBlocks()) {
      const rest = (selector.split(/[\s>+~]/)[0] ?? "").replace(/^\.max-\d+\\:/, "");
      // An arbitrary variant is \[...\]\: right after the max-* prefix; anything else is "plain".
      const key = rest.startsWith("\\[") ? (rest.match(/^\\\[.*?\\\]\\:/)?.[0] ?? rest) : "plain";
      groups.set(key, [...(groups.get(key) ?? []), width]);
    }
    expect(groups.get("plain")).toEqual(expect.arrayContaining([1180, 860, 480]));
    expect(groups.get("\\[\\&_li\\]\\:")).toEqual(expect.arrayContaining([860, 480]));
    for (const [group, widths] of groups) expect(widths, `group ${group}`).toEqual([...widths].sort((a, b) => b - a));
  });

  it("hover is a plain :hover without a media query", () => {
    expect(css).toContain(".hover\\:opacity-100:hover");
    expect(css).not.toContain("@media (hover: hover)");
  });

  it('rtl: compiles to html[dir="rtl"] like the reference (not :where)', () => {
    expect(css).toContain('html[dir="rtl"] .rtl\\:\\[transform\\:scaleX\\(-1\\)\\]');
    expect(css).not.toContain(":where(:dir(rtl)");
  });

  it('ar: compiles to html[lang="ar"]', () => {
    expect(css).toContain('html[lang="ar"] .ar\\:leading-\\[1\\.3\\]');
  });

  it("numeric utilities resolve through --spacing", () => {
    expect(css).toMatch(/\.inset-0\s*\{\s*inset:\s*0px/);
    expect(css).toMatch(/\.p-4\s*\{\s*padding:\s*calc\(var\(--spacing\)\s*\*\s*4\)/);
    expect(css).toMatch(/--spacing:\s*0?\.25rem/);
  });

  it("declares Norsal, Readex Pro and Phosphor-Light with their exact family names", () => {
    expect(css).toMatch(/font-family:\s*"Norsal"/);
    expect(css).toMatch(/font-family:\s*['"]Readex Pro['"]/);
    expect(css).toMatch(/font-family:\s*"Phosphor-Light"/);
  });

  it("does not scan files outside src (no stray utilities from docs or the reference)", () => {
    expect(css).not.toMatch(/\.container\s*\{/);
    // .sr-only exists only as the reference's own rule, never as Tailwind's utility (margin: -1px).
    const srOnly = css.match(/\.sr-only\s*\{[^}]*\}/g) ?? [];
    expect(srOnly).toHaveLength(1);
    expect(srOnly[0]).toMatch(/clip:\s*rect\(0 0 0 0\)/);
    expect(srOnly[0]).not.toMatch(/margin:\s*-1px/);
  });
});
