import { CST, Lexer } from "yaml";
import { generateAt, tokensCssPath, tokensTsPath } from "../tokens/generate.ts";
import { exists, isSymlinkTo, matchesAny, read, walk, type Check, type Failures } from "./context.ts";

export const featureShape: Check = {
  id: "feature-shape",
  run: ({ root }) => {
    const failures: Failures = [];
    const files = walk(root, "src/features");
    const features = new Set(files.map((file) => file.split("/")[2]).filter((name) => name !== undefined));
    for (const feature of features) {
      const own = files.filter((file) => file.startsWith(`src/features/${feature}/`));
      if (!own.includes(`src/features/${feature}/index.ts`)) {
        failures.push(
          `features/${feature} has no index.ts; add src/features/${feature}/index.ts as the feature entry`,
        );
      }
      if (!own.some((file) => file.endsWith(".test.ts") || file.endsWith(".test.tsx"))) {
        failures.push(
          `features/${feature} has no test file; add src/features/${feature}/*.test.ts or *.test.tsx`,
        );
      }
      for (const file of own) {
        const depth = file.split("/").length;
        if (depth > 4 && file.endsWith("/index.ts")) {
          failures.push(
            `${file} makes a nested feature folder; keep one folder per feature under src/features/<name>/`,
          );
        }
      }
    }
    for (const file of walk(root, "src")) {
      if (/(^|\/)features\//.test(file) && !file.startsWith("src/features/")) {
        failures.push(
          `${file} is in a features folder outside src/features; move it under src/features/<name>/`,
        );
      }
    }
    return failures;
  },
};

const allowedMarkdown = new Set([
  "README.md",
  "AGENTS.md",
  "CLAUDE.md",
  "GEMINI.md",
  "docs/PRD.md",
  "docs/PDD.md",
  "docs/TSD.md",
  "docs/learn_print.md",
  "docs/changes.md",
  ".github/pull_request_template.md",
  "DESIGN.md",
]);

export const markdownAllowlist: Check = {
  id: "markdown-allowlist",
  run: ({ root }) =>
    walk(root)
      .filter((file) => /\.md$/i.test(file))
      .filter((file) => !allowedMarkdown.has(file))
      .filter((file) => !file.startsWith(".agents/") && !file.startsWith(".cursor/"))
      .map((file) => `${file} is not an allowed markdown file`),
};

const lineCommentFiles = [".npmrc", ".gitignore", ".prettierignore", ".node-version"];

const yamlComments = (source: string): number => {
  let count = 0;
  for (const token of new Lexer().lex(source)) {
    if (CST.tokenType(token) === "comment") count++;
  }
  return count;
};

export const noCommentsConfig: Check = {
  id: "no-comments-config",
  run: ({ root }) => {
    const failures: Failures = [];
    for (const file of walk(root)) {
      if (file.startsWith(".cursor/")) continue;
      const name = file.split("/").at(-1) ?? file;
      if (/\.ya?ml$/.test(name)) {
        const count = yamlComments(read(root, file));
        if (count > 0) failures.push(`${file} has ${String(count)} comment(s)`);
      } else if (name.endsWith(".json")) {
        try {
          JSON.parse(read(root, file));
        } catch {
          failures.push(`${file} is not plain JSON (comments or trailing commas)`);
        }
      } else if (lineCommentFiles.includes(name)) {
        const lines = read(root, file).split("\n");
        lines.forEach((line, index) => {
          if (/^\s*[#;]/.test(line)) failures.push(`${file}:${String(index + 1)} is a comment`);
        });
      }
    }
    return failures;
  },
};

const pointers: readonly (readonly [string, string])[] = [
  ["CLAUDE.md", "AGENTS.md"],
  ["GEMINI.md", "AGENTS.md"],
  [".claude/rules", "../.agents/rules"],
  [".agent/rules", "../.agents/rules"],
];

export const agentPointers: Check = {
  id: "agent-pointers",
  run: ({ root }) => {
    const required = exists(root, ".agents/skills")
      ? [...pointers, [".claude/skills", "../.agents/skills"] as const]
      : pointers;
    return required
      .filter(([path, target]) => !isSymlinkTo(root, path, target))
      .map(([path, target]) => `${path} must be a symlink to ${target}`);
  },
};

export const tokensFresh: Check = {
  id: "tokens-fresh",
  run: ({ root }) => {
    const generated = generateAt(root);
    const failures: Failures = [];
    if (!exists(root, tokensCssPath) || read(root, tokensCssPath) !== generated.css) {
      failures.push(`${tokensCssPath} differs from design/tokens.json; run pnpm tokens`);
    }
    if (!exists(root, tokensTsPath) || read(root, tokensTsPath) !== generated.ts) {
      failures.push(`${tokensTsPath} differs from design/tokens.json; run pnpm tokens`);
    }
    return failures;
  },
};

const workspaceManifests = ["package.json", "tools/package.json"];

const dependencyFields = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];

const dependencyReasonsPath = "gates/dependency-reasons.json";
const cataloguePath = "gates/catalogue.json";

const reasonMap = (root: string): Record<string, unknown> => {
  if (!exists(root, dependencyReasonsPath)) return {};
  const parsed = JSON.parse(read(root, dependencyReasonsPath)) as unknown;
  return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
};

export const depsDocumented: Check = {
  id: "deps-documented",
  run: ({ root }) => {
    if (!exists(root, dependencyReasonsPath)) {
      return [`${dependencyReasonsPath} is missing; add package→reason entries there`];
    }
    const documented = reasonMap(root);
    const failures: Failures = [];
    if (Object.keys(documented).length === 0) {
      failures.push(`${dependencyReasonsPath} must be a non-empty JSON object of package→reason`);
    }
    for (const [name, reason] of Object.entries(documented)) {
      if (typeof reason !== "string" || reason.trim() === "") {
        failures.push(`${dependencyReasonsPath} ${name} needs a non-empty string reason`);
      }
    }
    for (const manifest of workspaceManifests.filter((path) => exists(root, path))) {
      const json = JSON.parse(read(root, manifest)) as Record<string, Record<string, string> | undefined>;
      for (const field of dependencyFields) {
        for (const [name, version] of Object.entries(json[field] ?? {})) {
          if (version.startsWith("workspace:")) continue;
          if (!(name in documented)) {
            failures.push(
              `${manifest} ${field} ${name} has no reason; add "${name}": "<why>" to ${dependencyReasonsPath}`,
            );
          }
        }
      }
    }
    return failures;
  },
};

const catalogueIds = (root: string): Set<string> => {
  if (!exists(root, cataloguePath)) return new Set();
  const parsed = JSON.parse(read(root, cataloguePath)) as unknown;
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return new Set();
  return new Set(Object.keys(parsed));
};

interface Correction {
  readonly gate?: unknown;
  readonly reason?: unknown;
}

export const correctionsGated: Check = {
  id: "corrections-gated",
  run: ({ root }) => {
    if (!exists(root, cataloguePath)) {
      return [`${cataloguePath} is missing; list every gate id as a key`];
    }
    const ids = catalogueIds(root);
    if (ids.size === 0) {
      return [`${cataloguePath} must be a non-empty JSON object of gate-id→description`];
    }
    const parsed = JSON.parse(read(root, "gates/corrections.json")) as unknown;
    if (!Array.isArray(parsed)) return ["gates/corrections.json must be an array"];
    return (parsed as Correction[]).flatMap((entry, index) => {
      if (entry.gate === null) {
        return typeof entry.reason === "string" && entry.reason.trim() !== ""
          ? []
          : [`entry ${String(index)} has "gate": null without a reason`];
      }
      if (typeof entry.gate !== "string" || !ids.has(entry.gate)) {
        return [
          `entry ${String(index)} names unknown gate ${JSON.stringify(entry.gate)}; add it to ${cataloguePath} or fix the id`,
        ];
      }
      return [];
    });
  },
};

export const agentsMachineSources: Check = {
  id: "agents-machine-sources",
  run: ({ root }) => {
    const failures: Failures = [];
    if (!exists(root, "AGENTS.md")) {
      failures.push("AGENTS.md is missing");
    }
    if (!exists(root, dependencyReasonsPath)) {
      failures.push(
        `missing ${dependencyReasonsPath}; add package→reason entries (deps-documented reads this file, not AGENTS.md)`,
      );
    }
    if (!exists(root, cataloguePath)) {
      failures.push(`missing ${cataloguePath}; list every gate id as a key for corrections-gated`);
    }
    return failures;
  },
};

type OwnershipFile = Readonly<Record<string, { readonly paths?: readonly string[] }>>;

export const featuresOwned: Check = {
  id: "features-owned",
  run: ({ root }) => {
    if (!exists(root, "ownership.json")) {
      return ["ownership.json is missing; every src/features/<name> folder needs a covering path"];
    }
    const ownership = JSON.parse(read(root, "ownership.json")) as OwnershipFile;
    const globs = Object.values(ownership).flatMap((entry) => entry.paths ?? []);
    const features = new Set(
      walk(root, "src/features")
        .map((file) => file.split("/")[2])
        .filter((name): name is string => name !== undefined),
    );
    return [...features]
      .sort((a, b) => a.localeCompare(b))
      .filter((feature) => !matchesAny(`src/features/${feature}/index.ts`, globs))
      .map(
        (feature) =>
          `src/features/${feature} is not covered by ownership.json; add paths including src/features/${feature}/**`,
      );
  },
};

export const featuresVitest: Check = {
  id: "features-vitest",
  run: ({ root }) => {
    const failures: Failures = [];
    if (!exists(root, "vitest.config.ts")) {
      return ["vitest.config.ts is missing"];
    }
    if (!exists(root, "package.json")) {
      return ["package.json is missing"];
    }
    const vitest = read(root, "vitest.config.ts");
    const gateTest = (JSON.parse(read(root, "package.json")) as { scripts?: Record<string, string> })
      .scripts?.["gate:test"];
    if (!/name:\s*["']features["']/.test(vitest)) {
      failures.push('vitest.config.ts must define a project with name: "features"');
    }
    if (!/src\/features\/\*\*\/\*\.test\.tsx?/.test(vitest)) {
      failures.push("vitest.config.ts features project must include src/features/**/*.test.ts");
    }
    if (typeof gateTest !== "string" || !/--project\s+features\b/.test(gateTest)) {
      failures.push("package.json scripts.gate:test must run vitest with --project features");
    }
    return failures;
  },
};
