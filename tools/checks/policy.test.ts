import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import type { Context } from "./context.ts";
import { branchName, ownedPaths, prTitle } from "./policy.ts";

const ownership = {
  "claude/home": { owner: "claude", paths: ["src/features/home/**"] },
  "claude/learn": { owner: "claude", paths: ["src/features/learn/**"] },
  "cursor/foundation": { owner: "cursor", paths: ["tools/**"] },
};

const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

const fixture = (): string => {
  const directory = mkdtempSync(join(tmpdir(), "policy-"));
  directories.push(directory);
  writeFileSync(join(directory, "ownership.json"), JSON.stringify(ownership));
  return directory;
};

const context = (directory: string, env: NodeJS.ProcessEnv): Context => ({
  root: directory,
  env: { ...env, GATE_BASE_OWNERSHIP: join(directory, "ownership.json") },
  args: [],
});

test("branch-name accepts case, suffixes and a single owner's free topic", async () => {
  for (const name of [
    "claude/home",
    "Claude/Home",
    "claude/home-hero",
    "claude/home/spacing",
    "cursor/relax-naming",
  ]) {
    expect(await branchName.run(context(fixture(), { GATE_BRANCH: name }))).toEqual([]);
  }
});

test("branch-name rejects an unknown owner, an ambiguous topic and a name with no topic", async () => {
  expect(await branchName.run(context(fixture(), { GATE_BRANCH: "grok/home" }))).toEqual([
    "grok is not an owner in ownership.json (owners: claude, cursor)",
  ]);
  expect(await branchName.run(context(fixture(), { GATE_BRANCH: "claude/homework" }))).toEqual([
    "claude/homework matches more than one entry in ownership.json (claude/home, claude/learn)",
  ]);
  expect(await branchName.run(context(fixture(), { GATE_BRANCH: "main" }))).toEqual([
    'main does not match <owner>/<topic> (letters, numbers, ".", "_" and "-")',
  ]);
});

test("owned-paths follows the resolved entry", async () => {
  const inside = fixture();
  writeFileSync(join(inside, "changed.txt"), "tools/checks/policy.ts\n");
  expect(
    await ownedPaths.run(
      context(inside, {
        GATE_BRANCH: "cursor/relax-naming",
        GATE_CHANGED_FILES: join(inside, "changed.txt"),
      }),
    ),
  ).toEqual([]);

  const feature = fixture();
  writeFileSync(join(feature, "changed.txt"), "src/features/home/index.ts\n");
  expect(
    await ownedPaths.run(
      context(feature, { GATE_BRANCH: "claude/home-hero", GATE_CHANGED_FILES: join(feature, "changed.txt") }),
    ),
  ).toEqual([]);

  const outside = fixture();
  writeFileSync(join(outside, "changed.txt"), "src/features/learn/index.ts\n");
  expect(
    await ownedPaths.run(
      context(outside, { GATE_BRANCH: "claude/home-hero", GATE_CHANGED_FILES: join(outside, "changed.txt") }),
    ),
  ).toEqual(["src/features/learn/index.ts is outside the paths claude/home-hero owns"]);
});

test("owned-paths prefers pull request base sha over GITHUB_BASE_REF", async () => {
  const directory = fixture();
  const ownership = {
    "cursor/foundation": { owner: "cursor", paths: [".cursor/**", "tools/**"] },
  };
  const baseOwnershipPath = join(directory, "base-ownership.json");
  writeFileSync(baseOwnershipPath, JSON.stringify(ownership));
  writeFileSync(join(directory, "changed.txt"), ".cursor/skills/help/SKILL.md\n");
  const event = join(directory, "event.json");
  writeFileSync(event, JSON.stringify({ pull_request: { base: { ref: "main", sha: "deadbeef" } } }));
  expect(
    await ownedPaths.run(
      context(directory, {
        GATE_BRANCH: "cursor/foundation-skills",
        GATE_CHANGED_FILES: join(directory, "changed.txt"),
        GATE_BASE_OWNERSHIP: baseOwnershipPath,
        GATE_EVENT: event,
        GITHUB_BASE_REF: "main",
      }),
    ),
  ).toEqual([]);
});

test("owned-paths does not grant paths when the topic is ambiguous", async () => {
  const directory = fixture();
  writeFileSync(join(directory, "changed.txt"), "src/features/home/index.ts\n");
  expect(
    await ownedPaths.run(
      context(directory, {
        GATE_BRANCH: "claude/homework",
        GATE_CHANGED_FILES: join(directory, "changed.txt"),
      }),
    ),
  ).toEqual([
    "claude/homework matches more than one entry in ownership.json on main (claude/home, claude/learn)",
  ]);
});

test("pr-title accepts a sentence and a conventional subject", async () => {
  for (const title of ["Add the home hero", "Feat: Add the home hero.", "a".repeat(256)]) {
    const directory = fixture();
    const event = join(directory, "event.json");
    writeFileSync(event, JSON.stringify({ pull_request: { title } }));
    expect(await prTitle.run(context(directory, { GATE_EVENT: event }))).toEqual([]);
  }
});

test("pr-title rejects an empty or oversized title", async () => {
  const empty = fixture();
  const emptyEvent = join(empty, "event.json");
  writeFileSync(emptyEvent, JSON.stringify({ pull_request: { title: "  " } }));
  expect(await prTitle.run(context(empty, { GATE_EVENT: emptyEvent }))).toEqual([
    "pull request title is empty",
  ]);

  const long = fixture();
  const longEvent = join(long, "event.json");
  writeFileSync(longEvent, JSON.stringify({ pull_request: { title: "a".repeat(257) } }));
  expect(await prTitle.run(context(long, { GATE_EVENT: longEvent }))).toEqual([
    "pull request title is 257 characters; the maximum is 256",
  ]);

  const missing = fixture();
  const missingEvent = join(missing, "event.json");
  writeFileSync(missingEvent, "{}");
  expect(await prTitle.run(context(missing, { GATE_EVENT: missingEvent }))).toEqual([
    "no pull request title in the event",
  ]);
});
