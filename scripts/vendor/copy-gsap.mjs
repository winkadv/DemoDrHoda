// Copies the installed GSAP UMD builds to public/vendor/gsap/<version>/ (Phase 8). The site loads
// them with a script tag after hydration (src/components/features/motion.ts) instead of bundling
// them, because the bundler lists dynamically imported chunks in the initial HTML. The versioned
// path lets the files be cached for a year. tests/unit/vendor-gsap.test.ts checks they match the
// installed package. Usage: node scripts/vendor/copy-gsap.mjs
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync("node_modules/gsap/package.json", "utf8"));
const out = `public/vendor/gsap/${version}`;
mkdirSync(out, { recursive: true });
for (const f of ["gsap.min.js", "ScrollTrigger.min.js"]) copyFileSync(`node_modules/gsap/dist/${f}`, `${out}/${f}`);
console.log(`GSAP ${version} → ${out}`);
