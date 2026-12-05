import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: [".work/**", "coverage/**"] },
  js.configs.recommended,
  {
    files: ["**/*.js"],
    languageOptions: { globals: globals.node },
    rules: {
      "no-var": "error",
      "prefer-const": "error",
      quotes: ["error", "double", { avoidEscape: true }],
      semi: ["error", "always"],
    },
  },
  {
    files: ["src/consequence-demo/public/**/*.js"],
    languageOptions: { globals: globals.browser },
  },
];
