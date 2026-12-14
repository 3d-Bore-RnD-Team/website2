import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import {
  agentsMachineSources,
  depsDocumented,
  featureShape,
  featuresOwned,
  featuresVitest,
  markdownAllowlist,
} from "./structure.ts";

const context = { root: process.cwd(), env: process.env, args: [] };
const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

test("feature-shape passes on this repository", () => {
  expect(featureShape.run(context)).toEqual([]);
});

test("features-owned passes on this repository", () => {
  expect(featuresOwned.run(context)).toEqual([]);
});

test("features-owned fails when a feature folder has no ownership path", () => {
  const directory = mkdtempSync(join(tmpdir(), "features-owned-"));
  directories.push(directory);
  mkdirSync(join(directory, "src/features/orphan"), { recursive: true });
  writeFileSync(join(directory, "src/features/orphan/index.ts"), "export {};\n");
  writeFileSync(
    join(directory, "ownership.json"),
    JSON.stringify({ "claude/home": { owner: "claude", paths: ["src/features/home/**"] } }),
  );
  expect(featuresOwned.run({ root: directory, env: process.env, args: [] })).toEqual([
    "src/features/orphan is not covered by ownership.json; add paths including src/features/orphan/**",
  ]);
});

test("features-vitest requires features in vitest and gate:test", () => {
  expect(featuresVitest.run(context)).toEqual([]);
});

test("features-vitest fails when the features project is dropped", () => {
  const directory = mkdtempSync(join(tmpdir(), "features-vitest-"));
  directories.push(directory);
  writeFileSync(join(directory, "vitest.config.ts"), "export default { test: { projects: [] } };\n");
  writeFileSync(
    join(directory, "package.json"),
    JSON.stringify({ scripts: { "gate:test": "vitest run --project server" } }),
  );
  expect(featuresVitest.run({ root: directory, env: process.env, args: [] })).toEqual([
    'vitest.config.ts must define a project with name: "features"',
    "vitest.config.ts features project must include src/features/**/*.test.ts",
    "package.json scripts.gate:test must run vitest with --project features",
  ]);
});

test("markdown-allowlist passes on this repository", () => {
  expect(markdownAllowlist.run(context)).toEqual([]);
});

test("deps-documented reads gates/dependency-reasons.json", () => {
  expect(depsDocumented.run(context)).toEqual([]);
});

test("agents-machine-sources requires gates json sources", () => {
  expect(agentsMachineSources.run(context)).toEqual([]);
});
