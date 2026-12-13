import js from "@eslint/js";
import tseslint from "typescript-eslint";
import { local } from "./tools/eslint-plugin-local/index.mjs";

const timerGlobals = ["setTimeout", "setInterval", "requestAnimationFrame", "requestIdleCallback"].map(
  (name) => ({ name, message: `[no-timers] ${name} is banned. Find the cause; never wait or poll.` }),
);

const timerProperties = ["window", "globalThis", "self"].flatMap((object) =>
  ["setTimeout", "setInterval", "requestAnimationFrame", "requestIdleCallback"].map((property) => ({
    object,
    property,
    message: `[no-timers] ${object}.${property} is banned. Find the cause; never wait or poll.`,
  })),
);

const pollingSyntax = {
  selector: "Property[key.name=/^(refreshInterval|refetchInterval|pollInterval)$/]",
  message: "[no-polling] Polling options are banned. Find the cause; never retry, wait or poll.",
};

const retrySyntax = {
  selector: "CallExpression[callee.name=/^(retry|sleep)$/]",
  message: "[no-retry] retry and sleep are banned. Find the cause.",
};

const determinismSyntax = [
  {
    selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
    message: "[determinism] Date.now() is banned in src. Pass the time in.",
  },
  {
    selector: "NewExpression[callee.name='Date'][arguments.length=0]",
    message: "[determinism] new Date() without an argument is banned in src. Pass the time in.",
  },
  {
    selector: "CallExpression[callee.object.name='Math'][callee.property.name='random']",
    message: "[determinism] Math.random() is banned in src. Use seeded fixtures.",
  },
];

const tokenValuesSyntax = [
  {
    selector: "Literal[value=/#[0-9a-fA-F]{3,8}\\b|\\b\\d+(\\.\\d+)?(px|rem|em)\\b|\\b(rgba?|hsla?)\\(/]",
    message: "[token-values] Literal design values are banned outside src/ui/tokens. Use tokens.",
  },
  {
    selector:
      "TemplateElement[value.raw=/#[0-9a-fA-F]{3,8}\\b|\\b\\d+(\\.\\d+)?(px|rem|em)\\b|\\b(rgba?|hsla?)\\(/]",
    message: "[token-values] Literal design values are banned outside src/ui/tokens. Use tokens.",
  },
];

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "dist/**",
      ".vercel/**",
      ".astro/**",
      ".cursor/**",
      "**/.tsbuild/**",
      "coverage/**",
      "reports/**",
      "test-results/**",
      "playwright-report/**",
    ],
  },
  {
    linterOptions: {
      noInlineConfig: true,
      reportUnusedDisableDirectives: "error",
    },
  },
  js.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ["*.config.ts"],
        },
        tsconfigRootDir: import.meta.dirname,
        ecmaFeatures: { jsx: true },
      },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true, "ts-check": true },
      ],
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/no-floating-promises": "error",
    },
  },
  {
    files: ["**/*.{mjs,cjs,js}"],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: {
      globals: { module: "readonly", require: "readonly", process: "readonly" },
    },
  },
  {
    plugins: { local },
    rules: {
      "local/no-comments": "error",
      "no-restricted-globals": ["error", ...timerGlobals],
      "no-restricted-properties": ["error", ...timerProperties],
      "no-restricted-syntax": ["error", pollingSyntax, retrySyntax],
    },
  },
  {
    files: ["src/**/*.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        pollingSyntax,
        retrySyntax,
        ...determinismSyntax,
        ...tokenValuesSyntax,
      ],
    },
  },
  {
    files: ["src/ui/tokens/**/*.ts"],
    rules: {
      "no-restricted-syntax": ["error", pollingSyntax, retrySyntax, ...determinismSyntax],
    },
  },
);
