import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".test-build/**",
    ".it-test-build/**",
    ".workspace-data/**",
    "Storage/**",
    // Agent skill packs are vendored instructions/tools, not app source.
    ".agents/**",
  ]),
]);

export default eslintConfig;
