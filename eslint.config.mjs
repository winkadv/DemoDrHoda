import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

/**
 * Tailwind exactness rules (plan 6.3.5). Each pattern produces computed values that differ
 * from the reference; use the exact arbitrary form shown in the message instead.
 */
const TAILWIND_DENY = [
  [String.raw`(?<![\w\[:-])text-(xs|sm|base|lg|xl|[2-9]xl)(?![\w-])`, "Named font sizes also set line-height. Use text-[15px]."],
  [String.raw`(?<![\w\[-])(bg|text|border|fill|stroke|outline|decoration)-[a-z][\w-]*\/\d+`, "Color opacity modifiers use color-mix. Use a named token such as bg-teal-15."],
  [String.raw`(?<![\w\[-])(shadow|ring|drop-shadow)(-[\w-]+)?(?![\w\]:-])`, "shadow/ring utilities add extra layers. Use [box-shadow:var(--shadow-wa-fab)]."],
  [String.raw`(?<![\w\[-])transition(-[a-z]+)?(?![\w\]:-])`, "transition utilities use a different property list. Use [transition:opacity_.3s]."],
  [String.raw`(?<![\w\[-])-?(translate|scale|rotate|skew)-(?!\[)`, "These write the separate translate/scale/rotate properties. Use [transform:...]."],
  [String.raw`(?<![\w\[-])(blur|backdrop-blur|brightness|grayscale)(-[\w]+)?(?![\w\](:-])`, "Filter utilities compose variables. Use [filter:...] or [backdrop-filter:...]."],
  [String.raw`(?<![\w\[-])rounded-full(?![\w-])`, "rounded-full is not 50%. Use rounded-circle."],
  [String.raw`(?<![\w\[-])border-(solid|dashed|dotted)(?![\w-])`, "border-solid sets all four sides. Use the exact shorthand, e.g. [border-top:1px_solid_var(--teal-15)]."],
  [String.raw`(?<![\w\[-])max-(sm|md|lg|xl|2xl)(?=:)`, "Default max-* variants exclude the boundary. Use max-860: etc."],
  [String.raw`(?<![\w\[-])origin-(left|right|top|bottom|center)(?![\w-])`, "origin-* emits a different value, and the minifier rewrites left to 0. Use [transform-origin:var(--origin-left,left)]."],
  [String.raw`(?<![\w\[-])justify-self-(start|end)(?![\w-])`, "justify-self-* emits flex-start/flex-end. Use [justify-self:end] where the reference writes end."],
];

const classNameRestrictions = TAILWIND_DENY.map(([pattern, message]) => ({
  selector: `JSXAttribute[name.name='className'] Literal[value=/${pattern}/], JSXAttribute[name.name='className'] TemplateElement[value.raw=/${pattern}/]`,
  message,
}));

const config = [
  { ignores: [".next/**", "node_modules/**", "_legacy/**", "reference/**", ".tmp/**", "public/**", "scripts/**", "drizzle/**"] },
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: "MemberExpression[object.name='sql'][property.name='raw']", message: "sql.raw is banned: use parameterized Drizzle queries (plan 10.2)." },
      ],
      // Reference markup uses plain <img>; next/image arrives with the media layer in Phase 3.
      "@next/next/no-img-element": "off",
    },
  },
  {
    // Public site only: these rules protect parity with the reference. The admin (v0.8) uses a
    // normal Tailwind setup of its own (src/styles/admin.css).
    files: ["src/app/(site)/**/*.tsx", "src/components/{c1,sections,layout,features,templates,seo}/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...classNameRestrictions,
        { selector: "MemberExpression[object.name='sql'][property.name='raw']", message: "sql.raw is banned: use parameterized Drizzle queries (plan 10.2)." },
      ],
    },
  },
  {
    // Admin text comes from the typed ar/en dictionaries (plan 9.1).
    files: ["src/app/(admin)/**/*.tsx", "src/components/admin/**/*.tsx"],
    rules: { "react/jsx-no-literals": ["error", { noStrings: true, ignoreProps: true, allowedStrings: ["/", "·", ",", "(", ")", "+", "×", ":", "-", "*"] }] },
  },
  {
    // All visible text comes from the database or the admin dictionaries (plan 6.2).
    files: ["src/components/{sections,layout,features,templates}/**/*.tsx"],
    rules: { "react/jsx-no-literals": ["error", { noStrings: true, ignoreProps: true, allowedStrings: ["/", "·", ",", "(", ")", "+", "×"] }] },
  },
];

export default config;
