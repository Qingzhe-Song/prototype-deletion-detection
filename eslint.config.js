import js from "@eslint/js";
import globals from "globals";

export default [
  // Benchmarks stage external source under .work.
  { ignores: [".work/**", "coverage/**"] },
  js.configs.recommended,
  {
    // These rules apply to the repository’s Node.js ES modules.
    files: ["**/*.js"],
    languageOptions: { globals: globals.node },
    rules: {
      "no-var": "error",
      "prefer-const": "error",
      quotes: ["error", "double", { avoidEscape: true }],
      semi: ["error", "always"],
    },
  },
];
