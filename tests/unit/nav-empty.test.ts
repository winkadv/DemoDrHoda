import { describe, expect, it } from "vitest";
import { withoutTargets, type NavTarget } from "@/lib/nav";

const nav: NavTarget[] = [
  { targetType: "path", targetRef: "about" }, { targetType: "path", targetRef: "results" },
  { targetType: "anchor", targetRef: "c1-journal" }, { targetType: "entity", targetRef: "technique:results" },
];

describe("menu links to empty sections", () => {
  it("drops pages and homepage anchors, keeps everything else", () => {
    expect(withoutTargets(nav, ["results", "journal"])).toEqual([nav[0], nav[3]]);
  });
  it("keeps the full menu when nothing is empty", () => expect(withoutTargets(nav, [])).toEqual(nav));
});
