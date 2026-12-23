import js from "@eslint/js";
import globals from "globals";
import { dependenciasEntreCamadas } from "./scripts/regras-fronteiras.js";

export default [
  {
    ignores: [
      "sistema-anterior/**",
      "vendor/**",
      "node_modules/**",
      ".claude/**",
      "docs/**",
    ],
  },
  {
    files: [
      "src/**/*.js",
      "test/**/*.js",
      "scripts/**/*.{js,mjs}",
      "eslint.config.js",
    ],
    ...js.configs.recommended,
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.node,
    },
    rules: {
      ...js.configs.recommended.rules,
      "no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", caughtErrors: "none" },
      ],
    },
  },
  {
    files: ["src/**/*.js"],
    plugins: { arquitetura: { rules: { "dependencias-entre-camadas": dependenciasEntreCamadas } } },
    rules: { "arquitetura/dependencias-entre-camadas": "error" },
  },
  {
    files: ["src/dominio/**/*.js", "src/aplicacao/casos-de-uso/**/*.js", "src/interfaces/tui/**/*.js"],
    rules: {
      "no-restricted-globals": ["error", {
        globals: ["process", "fetch", "WebSocket", "require", "module"],
        checkGlobalObject: true,
      }],
    },
  },
];
