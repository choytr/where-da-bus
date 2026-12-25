import js from "@eslint/js"
import { defineConfig, globalIgnores } from "eslint/config"
import expo from "eslint-plugin-expo"
import reactHooks from "eslint-plugin-react-hooks"
import globals from "globals"
import tseslint from "typescript-eslint"

/** Each folder can only import from the ones after it. See ARCHITECTURE.md. */
const LAYERS = ["app", "features", "components", "data", "lib"]

const layerRules = LAYERS.slice(1).map((layer, index) => ({
  files: [`${layer}/**/*.{ts,tsx}`],
  ignores: ["**/__{tests,mocks}__/**"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: ["testing", ...LAYERS.slice(0, index + 1)].flatMap(
              folder => [`@/${folder}/**`, `../**/${folder}/**`],
            ),
            message: `${layer}/ can't use this. See ARCHITECTURE.md.`,
          },
        ],
      },
    ],
  },
}))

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
  ...layerRules,
)
