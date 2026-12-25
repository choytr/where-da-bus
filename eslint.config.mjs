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

// Selectors for the order of a component's file.
const named = pattern =>
  `:matches(FunctionDeclaration[id.name=${pattern}], ` +
  `VariableDeclaration:has(> VariableDeclarator[id.name=${pattern}]))`
const COMPONENT = `:matches(ExportNamedDeclaration, ExportDefaultDeclaration):has(> ${named("/^[A-Z].*[a-z]/")})`
const STYLES = `:matches(${named("/styles?$/i")}, ExportNamedDeclaration:has(> ${named("/styles?$/i")}))`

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
      tseslint.configs.recommendedTypeChecked,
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
      "@typescript-eslint/consistent-type-assertions": [
        "error",
        { assertionStyle: "never" },
      ],
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/method-signature-style": "error",
      "@typescript-eslint/no-unnecessary-condition": "error",
      "@typescript-eslint/prefer-optional-chain": "error",
      "@typescript-eslint/restrict-template-expressions": [
        "error",
        { allowNumber: true },
      ],
      "@typescript-eslint/switch-exhaustiveness-check": [
        "error",
        { considerDefaultExhaustiveForUnions: true },
      ],
      "expo/no-dynamic-env-var": "error",
      "expo/no-env-var-destructuring": "error",
    },
  },
  {
    files: ["**/*.tsx"],
    ignores: ["**/__{tests,mocks}__/**", "testing/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: `Program > ${COMPONENT} ~ :not(${COMPONENT}, ${STYLES})`,
          message: "Only styles come after a component. Move this above it.",
        },
      ],
    },
  },
  {
    files: ["**/__tests__/**", "**/__mocks__/**", "testing/**"],
    rules: {
      // The props of a rendered element have no types.
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      // A fake for something asynchronous often has nothing to wait for.
      "@typescript-eslint/require-await": "off",
    },
  },
  ...layerRules,
)
