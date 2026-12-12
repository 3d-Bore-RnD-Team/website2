import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync } from "node:fs";
import { join, sep } from "node:path";

export type Failures = string[];

export interface Context {
  readonly root: string;
  readonly env: NodeJS.ProcessEnv;
  readonly args: readonly string[];
}

export interface Check {
  readonly id: string;
  readonly run: (context: Context) => Failures | Promise<Failures>;
}

const skippedDirectories = new Set([
  "node_modules",
  ".git",
  ".next",
  ".tsbuild",
  "coverage",
  "reports",
  "test-results",
  "playwright-report",
]);

export const walk = (root: string, start = ""): string[] => {
  const directory = join(root, start);
  if (!existsSync(directory)) return [];
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = start === "" ? entry.name : `${start}/${entry.name}`;
    if (entry.isDirectory()) {
      if (!skippedDirectories.has(entry.name)) files.push(...walk(root, path));
    } else {
      files.push(path);
    }
  }
  return files;
};

export const read = (root: string, path: string): string => readFileSync(join(root, path), "utf8");

export const exists = (root: string, path: string): boolean => existsSync(join(root, path));

export const isSymlinkTo = (root: string, path: string, target: string): boolean => {
  const full = join(root, path);
  const stat = lstatSync(full, { throwIfNoEntry: false });
  if (stat?.isSymbolicLink() !== true) return false;
  return readlinkSync(full).split(sep).join("/") === target;
};

export const section = (markdown: string, heading: RegExp): string => {
  const lines = markdown.split("\n");
  const start = lines.findIndex((line) => heading.test(line));
  if (start === -1) return "";
  const level = /^#+/.exec(lines[start] ?? "")?.[0].length ?? 2;
  const end = lines.findIndex(
    (line, index) => index > start && new RegExp(`^#{1,${String(level)}} `).test(line),
  );
  return lines.slice(start + 1, end === -1 ? undefined : end).join("\n");
};

export const tableRows = (markdown: string): string[][] =>
  markdown
    .split("\n")
    .filter((line) => line.startsWith("|") && !/^\|[\s|:-]+\|$/.test(line))
    .slice(1)
    .map((line) =>
      line
        .slice(1, -1)
        .split("|")
        .map((cell) => cell.trim()),
    );

export const globToRegExp = (glob: string): RegExp => {
  let pattern = "";
  for (let index = 0; index < glob.length; index++) {
    const char = glob.charAt(index);
    if (char === "*" && glob.charAt(index + 1) === "*") {
      const slash = glob.charAt(index + 2) === "/";
      pattern += slash ? "(?:.*/)?" : ".*";
      index += slash ? 2 : 1;
    } else if (char === "*") {
      pattern += "[^/]*";
    } else if (char === "?") {
      pattern += "[^/]";
    } else {
      pattern += char.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    }
  }
  return new RegExp(`^${pattern}$`);
};

export const matchesAny = (path: string, globs: readonly string[]): boolean =>
  globs.some((glob) => globToRegExp(glob).test(path));
