import js from "@eslint/js";
import globals from "globals";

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
];
