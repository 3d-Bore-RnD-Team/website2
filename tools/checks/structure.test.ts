import { expect, test } from "vitest";
import { featureShape, markdownAllowlist } from "./structure.ts";

const context = { root: process.cwd(), env: process.env, args: [] };

test("feature-shape passes on this repository", () => {
  expect(featureShape.run(context)).toEqual([]);
});

test("markdown-allowlist passes on this repository", () => {
  expect(markdownAllowlist.run(context)).toEqual([]);
});
