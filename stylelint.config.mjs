const tokenProperties = [
  "color",
  "background-color",
  "border-color",
  "fill",
  "stroke",
  "font-family",
  "font-size",
  "font-weight",
  "line-height",
  "/^margin/",
  "/^padding/",
  "gap",
  "row-gap",
  "column-gap",
  "border-radius",
  "box-shadow",
  "border-width",
];

const tailwindAtRules = [
  "theme",
  "custom-variant",
  "apply",
  "source",
  "utility",
  "plugin",
  "variant",
  "reference",
  "config",
];

export default {
  extends: ["stylelint-config-standard"],
  plugins: ["stylelint-declaration-strict-value"],
  ignoreFiles: ["src/ui/tokens/**", "**/node_modules/**", "dist/**"],
  ignoreDisables: true,
  reportNeedlessDisables: true,
  rules: {
    "at-rule-no-unknown": [true, { ignoreAtRules: tailwindAtRules }],
    "import-notation": null,
    "at-rule-empty-line-before": null,
    "scale-unlimited/declaration-strict-value": [
      tokenProperties,
      {
        ignoreValues: ["inherit", "currentColor", "currentcolor", "transparent", "0", "none", "auto"],
        disableFix: true,
        message: "[token-values-css] Use a token var(--…) for this property.",
      },
    ],
    "color-no-hex": [true, { message: "[token-values-css] Hex colors are banned; use a token." }],
    "color-named": ["never", { message: "[token-values-css] Named colors are banned; use a token." }],
    "function-disallowed-list": [
      ["rgb", "rgba", "hsl", "hsla"],
      { message: "[token-values-css] Color functions are banned; use a token." },
    ],
    "unit-disallowed-list": [
      ["px", "rem", "em"],
      { message: "[token-values-css] Length units are banned; use a token." },
    ],
    "property-disallowed-list": [
      ["/^transition/", "/^animation/"],
      { message: "[token-values-css] Motion is banned until motion tokens exist." },
    ],
    "comment-no-empty": [true, { message: "[no-comments-css] Comments are not allowed." }],
    "comment-word-disallowed-list": [
      ["/[\\s\\S]/"],
      { message: "[no-comments-css] Comments are not allowed." },
    ],
  },
};
