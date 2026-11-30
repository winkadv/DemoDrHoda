/**
 * SINGLE SOURCE OF TRUTH for design tokens (plan 6.3.2).
 * Every value is copied exactly from reference/atelier.html and checked by
 * src/styles/tokens.test.ts against tests/parity/reference-tokens.json.
 *
 * Tailwind's default theme is NOT imported (see src/styles/site.css), so only these
 * tokens exist; anything else must be an exact arbitrary value such as text-[15px].
 */
import plugin from "tailwindcss/plugin";

export const colors = {
  teal: "#005A54",
  sand: "#EAD8C5",
  "teal-deep": "#00423D",
  "teal-ink": "#012E2A",
  "teal-70": "rgba(0, 90, 84, .7)",
  "teal-50": "rgba(0, 90, 84, .5)",
  "teal-15": "rgba(0, 90, 84, .15)",
  "teal-08": "rgba(0, 90, 84, .08)",
  "sand-soft": "#F2E7DB",
  "sand-mist": "#F8F2EC",
  "sand-deep": "#DCC5AD",
  "sand-60": "rgba(234, 216, 197, .6)",
  "sand-55": "rgba(234, 216, 197, .55)",
  "sand-20": "rgba(234, 216, 197, .2)",
  "sand-07": "rgba(234, 216, 197, .07)",
  "sand-03": "rgba(234, 216, 197, .03)",
  "nav-solid": "rgba(234, 216, 197, .92)",
  "caption-veil": "rgba(234,216,197,.88)",
  struck: "rgba(1, 46, 42, .55)",
  error: "#A0322A",
  "error-on-dark": "#F3C2B3",
  "sand-hover": "#fff8f0",
  white: "#ffffff",
  "white-short": "#fff",
  wa: "#25D366",
  "wa-hover": "#1EBE5D",
  transparent: "transparent",
  current: "currentColor",
} as const;

/** The :root custom properties exactly as declared in the reference. */
export const rootVars = {
  "--teal": colors.teal,
  "--sand": colors.sand,
  "--teal-deep": colors["teal-deep"],
  "--teal-ink": colors["teal-ink"],
  "--teal-70": "rgba(0, 90, 84, .7)",
  "--teal-50": "rgba(0, 90, 84, .5)",
  "--teal-15": "rgba(0, 90, 84, .15)",
  "--teal-08": "rgba(0, 90, 84, .08)",
  "--sand-soft": colors["sand-soft"],
  "--sand-mist": colors["sand-mist"],
  "--sand-deep": colors["sand-deep"],
  "--sand-60": "rgba(234, 216, 197, .6)",
  "--sand-20": "rgba(234, 216, 197, .2)",
  "--font": '"Norsal", "Readex Pro", system-ui, sans-serif',
  "--ease": "cubic-bezier(.16, 1, .3, 1)",
  "--dock-h": "56px",
} as const;

export const spacing = {
  pad: "clamp(20px, 5vw, 72px)",
  nav: "76px",
  "scroll-offset": "84px",
  section: "clamp(100px, 16vh, 180px)",
  "section-philo": "clamp(110px, 18vh, 220px)",
  "section-shot": "clamp(80px, 14vh, 160px)",
  "section-close": "clamp(100px, 18vh, 200px)",
  "foot-gap": "clamp(90px, 16vh, 180px)",
} as const;

/** All media queries in the reference are max-width; largest first so smaller ones win. */
export const maxScreens = [1180, 1100, 960, 860, 760, 560, 520, 480] as const;

export const zIndex = { 0: "0", 1: "1", 2: "2", nav: "100", fab: "120", menu: "250", overlay: "300" } as const;

export const durations = [200, 300, 400, 500, 600, 800, 900, 1200] as const;

export const shadows = {
  "wa-fab": "0 10px 26px rgba(37, 211, 102, .35), 0 2px 6px rgba(1, 46, 42, .2)",
  "field-focus": "0 1px 0 var(--teal)",
} as const;

/** GSAP values used by src/motion (never retyped elsewhere). */
export const motion = {
  eases: { expoOut: "expo.out", power3Out: "power3.out", power2Out: "power2.out", expoInOut: "expo.inOut", elastic: "elastic.out(1, .3)" },
  brandColor: colors.teal,
} as const;

const config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    colors,
    fontFamily: { brand: ["Norsal", '"Readex Pro"', "system-ui", "sans-serif"] },
    spacing,
    maxWidth: { wrap: "1440px" },
    borderRadius: { none: "0", circle: "50%" },
    // Shadows are applied as [box-shadow:var(--shadow-wa-fab)]: Tailwind shadow-* adds extra layers.
    boxShadow: {},
    zIndex,
    transitionTimingFunction: { brand: "cubic-bezier(.16, 1, .3, 1)" },
    transitionDuration: Object.fromEntries(durations.map((d) => [String(d), `${d}ms`])),
    extend: {
      keyframes: { spin: { to: { transform: "rotate(360deg)" } } },
      animation: { spin: "spin .8s linear infinite" },
    },
  },
  plugins: [
    plugin(({ addBase, addVariant, addUtilities }) => {
      addBase({ ":root": { ...rootVars, ...Object.fromEntries(Object.entries(shadows).map(([k, v]) => [`--shadow-${k}`, v])) } });
      // Scoped variables of the .c1 direction wrapper (reference: .c1 { --pad: ... }).
      addUtilities({ ".vars-c1": { "--pad": spacing.pad } });
      addVariant("ar", 'html[lang="ar"] &');
      addVariant("en", 'html[lang="en"] &');
      for (const w of maxScreens) addVariant(`max-${w}`, `@media (max-width: ${w}px)`);
    }),
  ],
};

export default config;
