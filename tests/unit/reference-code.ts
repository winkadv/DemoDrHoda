// Extracts original logic from reference/atelier.html for differential tests (plan 12, Phase 2).
import fs from "node:fs";

const html = fs.readFileSync("reference/atelier.html", "utf8");
const c1 = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][1]![1]!;

function between(src: string, start: string, end: string): string {
  const i = src.indexOf(start);
  const j = src.indexOf(end, i + start.length);
  if (i < 0 || j < 0) throw new Error(`Cannot find code between ${start} and ${end}`);
  return src.slice(i, j);
}

/** The reference's quiz decision: answers (option indexes per question) → technique key. */
export function originalQuiz(): (a: number[]) => string {
  const code = between(c1, 'let k = "shot";', "const r = this.REC[k]");
  return new Function("a", `${code}\nreturn k;`) as (a: number[]) => string;
}

/** The reference's clinic schedule object. */
export function originalClinics(): Record<string, { dow: number[]; from: number; to: number; q: string }> {
  const code = between(c1, "const C1_CLINICS = {", "};");
  return new Function(`${code}};\nreturn C1_CLINICS;`)() as never;
}

/**
 * The reference's days(st) for a fixed "now" (local time), returning ISO dates exactly as the
 * reference's App.iso() would.
 */
export function originalDays(): (clinicKey: string, now: Date) => string[] {
  const body = between(c1, "days(st) {", "slots(st)").replace(/^days\(st\) \{/, "").replace(/\},\s*$/, "");
  const clinics = originalClinics();
  return (clinicKey, now) => {
    class FixedDate extends Date {
      constructor(...args: unknown[]) {
        if (args.length === 0) super(now.getTime());
        else super(...(args as [number]));
      }
    }
    const fn = new Function("st", "C1_CLINICS", "Date", body) as (st: object, c: object, d: unknown) => Date[];
    const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return fn({ clinic: clinicKey }, clinics, FixedDate).map(iso);
  };
}
