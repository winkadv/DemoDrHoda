// Phase 8 load test (plan 12, Phase 8): visitors reading pages in both languages against the
// origin (no Cloudflare), read-only: no form is submitted, so nothing is written.
// Gate: under 1% failed requests, p95 page time under 800 ms with 20 concurrent visitors.
// Run with Docker (no local k6 install needed):
//   docker run --rm -i -e BASE=http://host.docker.internal:3100 grafana/k6:1.3.0 run - < scripts/perf/load.k6.js
import http from "k6/http";
import { check, sleep } from "k6";

const BASE = __ENV.BASE || "http://localhost:3100";
const PAGES = [
  "/ar", "/en", "/ar/techniques", "/en/techniques/elite-shot", "/ar/techniques/elite-plus", "/en/techniques/compare",
  "/ar/clinics/tanta", "/en/clinics/zagazig", "/ar/journal", "/en/faq", "/ar/book", "/en/about", "/ar/process", "/en/results",
];

export const options = {
  scenarios: {
    readers: {
      executor: "ramping-vus",
      stages: [{ duration: "20s", target: 20 }, { duration: "60s", target: 20 }, { duration: "10s", target: 0 }],
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{kind:page}": ["p(95)<800"],
  },
};

export default function () {
  const path = PAGES[Math.floor(Math.random() * PAGES.length)];
  const res = http.get(`${BASE}${path}`, { tags: { kind: "page" }, headers: { "accept-encoding": "gzip, br" } });
  check(res, { "status 200": (r) => r.status === 200, "has html": (r) => (r.body || "").includes("</html>") });
  // A static asset and the sitemap now and then, like a real visit.
  if (Math.random() < 0.2) http.get(`${BASE}/sitemap.xml`, { tags: { kind: "sitemap" } });
  sleep(1 + Math.random() * 2);
}
