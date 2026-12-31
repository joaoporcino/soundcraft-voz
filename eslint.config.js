import js from "@eslint/js";
import globals from "globals";
import { dependenciasEntreCamadas } from "./scripts/regras-fronteiras.js";

// Variáveis que localizam armazenamento: só a composição as lê.
const ARMAZENAMENTO = "/^SOUNDCRAFT_(BANCO|REGISTRO|GRAVACOES|SESSAO_RETORNO)$/";
const escolhaDeArmazenamento = [
  `MemberExpression > Identifier.property[name=${ARMAZENAMENTO}]`,
  `MemberExpression > Literal.property[value=${ARMAZENAMENTO}]`,
  `ObjectPattern > Property > Identifier.key[name=${ARMAZENAMENTO}]`,
].map((selector) => ({ selector, message: "A interface não escolhe armazenamento; use a composição em src/composicao." }));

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
    files: ["src/interfaces/**/*.js"],
    rules: { "no-restricted-syntax": ["error", ...escolhaDeArmazenamento] },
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
