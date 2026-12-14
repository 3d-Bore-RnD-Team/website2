module.exports = {
  forbidden: [
    {
      name: "features-not-to-server",
      comment:
        "A feature must not import src/server. Move shared code to src/ui or call the server from src/pages only.",
      severity: "error",
      from: { path: "^src/features" },
      to: { path: "^src/server" },
    },
    {
      name: "server-not-to-features",
      comment: "src/server must not import src/features. Keep domain logic in server; pages compose both.",
      severity: "error",
      from: { path: "^src/server" },
      to: { path: "^src/features" },
    },
    {
      name: "ui-imports-neither",
      comment: "src/ui must not import features or server. Keep ui as a shared leaf.",
      severity: "error",
      from: { path: "^src/ui" },
      to: { path: "^src/(features|server)" },
    },
    {
      name: "feature-isolation",
      comment: "Features must not import other features. Share via src/ui or lift composition to src/pages.",
      severity: "error",
      from: { path: "^src/features/([^/]+)/" },
      to: { path: "^src/features/", pathNot: "^src/features/$1/" },
    },
    {
      name: "no-circular",
      comment: "Remove the import cycle; extract a shared module that both sides can import.",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-orphans",
      comment: "Wire this file from an entry, or delete it if unused.",
      severity: "error",
      from: {
        orphan: true,
        pathNot: [
          "\\.d\\.ts$",
          "\\.(test|e2e)\\.tsx?$",
          "^src/features/[^/]+/index\\.ts$",
          "^src/ui/tokens/",
          "^src/ui/components/",
          "^src/pages/",
        ],
      },
      to: {},
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: ["(^|/)(dist|\\.astro|\\.tsbuild)/"] },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
      extensions: [".ts", ".tsx", ".js", ".mjs", ".cjs"],
      mainFields: ["module", "main", "types"],
    },
    preserveSymlinks: false,
    combinedDependencies: false,
  },
};
