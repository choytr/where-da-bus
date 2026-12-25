import js from "@eslint/js"
import { defineConfig, globalIgnores } from "eslint/config"
import expo from "eslint-plugin-expo"
import reactHooks from "eslint-plugin-react-hooks"
import globals from "globals"
import tseslint from "typescript-eslint"

export default defineConfig(
  globalIgnores([".claude/", ".expo/", "dist/", "android/", "ios/"]),
  {
    files: ["**/*.{js,mjs}"],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
    ],
    plugins: { expo },
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-import-type-side-effects": "error",
      // A leading underscore marks an argument a signature needs but a body doesn't.
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          ignoreRestSiblings: true,
        },
      ],
      // Metro turns a `require` of an asset into its id.
      "@typescript-eslint/no-require-imports": ["error", { allow: ["\\.db$"] }],
      // React Native Testing Library's `render` and `fireEvent` return promises,
      // and a test that forgets to await one fails somewhere unrelated.
      "@typescript-eslint/no-floating-promises": "error",
      "expo/no-dynamic-env-var": "error",
      "expo/no-env-var-destructuring": "error",
    },
  },
  {
    files: ["**/*.test.{ts,tsx}"],
    rules: {
      // `jest.mock` factories are hoisted above imports, so they need `require`.
      "@typescript-eslint/no-require-imports": "off",
    },
  },
)
