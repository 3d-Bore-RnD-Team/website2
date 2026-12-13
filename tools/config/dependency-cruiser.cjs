module.exports = {
  forbidden: [
    {
      name: "features-not-to-server",
      severity: "error",
      from: { path: "^src/features" },
      to: { path: "^src/server" },
    },
    {
      name: "server-not-to-features",
      severity: "error",
      from: { path: "^src/server" },
      to: { path: "^src/features" },
    },
    {
      name: "ui-imports-neither",
      severity: "error",
      from: { path: "^src/ui" },
      to: { path: "^src/(features|server)" },
    },
    {
      name: "feature-isolation",
      severity: "error",
      from: { path: "^src/features/([^/]+)/" },
      to: { path: "^src/features/", pathNot: "^src/features/$1/" },
    },
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-orphans",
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
