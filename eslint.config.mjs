import js from "@eslint/js";
import globals from "globals";

const extensionGlobals = {
  ...globals.webextensions,
  YTE: "readonly", // defined by shared/defaults.js
};

export default [
  { ignores: ["dist/", "node_modules/"] },
  js.configs.recommended,
  {
    // Extension code runs as classic scripts, not modules.
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: { ...globals.browser, ...extensionGlobals },
    },
    rules: {
      "no-unused-vars": ["error", { caughtErrors: "none" }],
      eqeqeq: ["error", "always"],
      "no-var": "error",
      "prefer-const": "error",
    },
  },
  {
    files: ["background/**/*.js"],
    languageOptions: {
      globals: { ...globals.serviceworker, ...extensionGlobals },
    },
  },
  {
    // Tooling (this config, build scripts) runs in Node as ES modules.
    files: ["**/*.mjs"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: globals.node,
    },
  },
];
