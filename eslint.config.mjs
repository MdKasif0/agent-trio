import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// eslint-config-next registers jsx-a11y but only turns on a handful of its rules: use the full recommended set.
const jsxA11y = nextVitals.find((c) => c.plugins?.["jsx-a11y"])?.plugins["jsx-a11y"];
const a11yRecommended = jsxA11y?.flatConfigs?.recommended?.rules ?? jsxA11y?.configs?.recommended?.rules ?? {};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    name: "agent-trio/quality",
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      ...a11yRecommended,
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-console": ["error", { allow: ["warn", "error"] }],
      "prefer-const": "error",
      "no-var": "error",
      "object-shorthand": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "react/jsx-no-useless-fragment": ["error", { allowExpressions: true }],
      "react/self-closing-comp": "error",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".netlify/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
