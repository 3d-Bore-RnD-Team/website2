import { expect, test } from "vitest";
import { agentsMachineSources, depsDocumented, featureShape, markdownAllowlist } from "./structure.ts";

const context = { root: process.cwd(), env: process.env, args: [] };

test("feature-shape passes on this repository", () => {
  expect(featureShape.run(context)).toEqual([]);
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
