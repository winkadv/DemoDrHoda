/**
 * GSAP and ScrollTrigger loaded after hydration (Phase 8), from the versioned copies in
 * public/vendor (scripts/vendor/copy-gsap.mjs), not from the bundle: the bundler lists even
 * dynamically imported chunks in the initial HTML, where they compete with the hero image and the
 * hydration work. Every caller gets the same promise; once resolved, `.then` callbacks run before
 * the next paint. Only types come from the package here.
 */
type Gsap = typeof import("gsap").default;
type Motion = { gsap: Gsap; ScrollTrigger: typeof import("gsap/ScrollTrigger").ScrollTrigger };
type MotionWindow = Window & { gsap?: Gsap; ScrollTrigger?: Motion["ScrollTrigger"] };

/** Must equal the installed (pinned) gsap version; tests/unit/vendor-gsap.test.ts checks it. */
export const GSAP_VERSION = "3.13.0";
export const GSAP_BASE = `/vendor/gsap/${GSAP_VERSION}`;

let loading: Promise<Motion> | null = null;

function script(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.src = src;
    el.async = false; // ScrollTrigger needs gsap first; ordered, still non-blocking
    el.onload = () => resolve();
    el.onerror = () => { loading = null; reject(new Error(`could not load ${src}`)); };
    document.head.appendChild(el);
  });
}

export function loadMotion(): Promise<Motion> {
  loading ??= Promise.all([script(`${GSAP_BASE}/gsap.min.js`), script(`${GSAP_BASE}/ScrollTrigger.min.js`)]).then(() => {
    const w = window as MotionWindow;
    w.gsap!.registerPlugin(w.ScrollTrigger!);
    return { gsap: w.gsap!, ScrollTrigger: w.ScrollTrigger! };
  });
  return loading;
}
