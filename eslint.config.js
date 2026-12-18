// Lint rules. Deliberately small for now, same set as typescript-eslint's
// recommended preset, no style rules. Add rules only when they catch a real bug.
import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["node_modules/**", "dist/**", "out/**", "keys/**", ".export/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // Plain scripts run under Node, not the browser.
    files: ["**/*.mjs", "**/*.cjs", "**/*.js"],
    languageOptions: {
      globals: { process: "readonly", console: "readonly", Buffer: "readonly", setTimeout: "readonly", URL: "readonly", fetch: "readonly" },
    },
  },
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
);
