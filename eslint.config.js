import js from "@eslint/js";
import tseslint from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";

export default [
  { ignores: ["dist/", "playwright-report/", "test-results/"] },
  { ...js.configs.recommended, files: ["**/*.js"] },
  ...tseslint.configs.recommended,
  { files: ["**/*.tsx"], plugins: { "react-hooks": hooks }, rules: {
    "react-hooks/rules-of-hooks": "error",
    "react-hooks/exhaustive-deps": "error",
  } },
];
