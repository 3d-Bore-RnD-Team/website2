import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  exists,
  read,
  section,
  tableRows,
  walk,
  type Check,
  type Context,
  type Failures,
} from "./context.ts";

type Kind = "Property" | "Type" | "Lint" | "Component" | "Integration" | "e2e";

interface Ownership {
  readonly id: string;
  readonly kind: Kind;
  readonly owner: string;
}

interface DeclaredTest {
  readonly id: string;
  readonly name: string;
  readonly file: string;
  readonly source: string;
}

const kinds = new Set<string>(["Property", "Type", "Lint", "Component", "Integration", "e2e"]);

export const catalogueMarkdown = (root: string): string => {
  if (exists(root, "docs/SDD.md")) return read(root, "docs/SDD.md");
  if (exists(root, "docs/PDD.md")) return read(root, "docs/PDD.md");
  return "";
};

const ownerships = (root: string): Ownership[] =>
  tableRows(section(catalogueMarkdown(root), /^### 7a\. /)).flatMap((row) => {
    const ids = (row[0] ?? "").match(/INV-[A-Z]\d+a?/g) ?? [];
    const rowKinds = (row[1] ?? "")
      .split(",")
      .map((kind) => kind.trim())
      .filter((kind): kind is Kind => kinds.has(kind));
    const owner = /`([^`]+)`/.exec(row[2] ?? "")?.[1];
    if (owner === undefined) return [];
    return ids.flatMap((id) => rowKinds.map((kind) => ({ id, kind, owner })));
  });

const testFile = /\.(test\.tsx?|e2e\.ts)$/;

const declaration = /\b(?:test|it|describe)\(\s*(["'`])((INV-[A-Z]\d+a?)\b[^"'`]*)\1/g;

const declaredTests = (root: string, owner: string): DeclaredTest[] =>
  walk(root, owner)
    .filter((file) => testFile.test(file))
    .flatMap((file) => {
      const source = read(root, file);
      return [...source.matchAll(declaration)].map((match) => ({
        id: match[3] ?? "",
        name: match[2] ?? "",
        file,
        source,
      }));
    });

const kindMatches = (kind: Kind, test: DeclaredTest): boolean => {
  switch (kind) {
    case "Property":
      return /from\s+["']fast-check["']/.test(test.source);
    case "e2e":
      return test.file.endsWith(".e2e.ts");
    case "Lint":
      return test.file.endsWith(".test.ts") && /\bproveGate\b/.test(test.source);
    case "Type":
      return (
        test.file.endsWith(".test.ts") &&
        (/\bproveGate\b/.test(test.source) ||
          (/\bexpectTypeOf\b/.test(test.source) &&
            /\.not\s*\.\s*(?:to\w*Type\w*|toExtend)\b/.test(test.source)))
      );
    case "Component":
      return test.file.endsWith(".test.tsx");
    case "Integration":
      return test.file.endsWith(".test.ts");
  }
};

const owned = (root: string): Ownership[] => ownerships(root).filter((row) => exists(root, row.owner));

export const notYetOwned = (root: string): Ownership[] =>
  ownerships(root).filter((row) => !exists(root, row.owner));

interface ResultEntry {
  readonly file: string;
  readonly titles: readonly string[];
  readonly passed: boolean;
}

interface VitestReport {
  readonly testResults?: readonly {
    readonly name: string;
    readonly assertionResults: readonly {
      readonly title: string;
      readonly ancestorTitles: readonly string[];
      readonly status: string;
    }[];
  }[];
}

interface PlaywrightSuite {
  readonly title: string;
  readonly file?: string;
  readonly suites?: readonly PlaywrightSuite[];
  readonly specs?: readonly {
    readonly title: string;
    readonly file: string;
    readonly ok: boolean;
    readonly tests: readonly { readonly results: readonly { readonly status: string }[] }[];
  }[];
}

interface PlaywrightReport {
  readonly config?: { readonly rootDir?: string };
  readonly suites?: readonly PlaywrightSuite[];
}

const playwrightEntries = (
  suite: PlaywrightSuite,
  ancestors: readonly string[],
  rootDir: string,
  root: string,
): ResultEntry[] => {
  const titles = suite.title === "" || suite.title === suite.file ? ancestors : [...ancestors, suite.title];
  const own = (suite.specs ?? []).map((spec) => ({
    file: relativeTo(root, join(rootDir, spec.file)),
    titles: [...titles, spec.title],
    passed: spec.ok && spec.tests.every((t) => t.results.some((r) => r.status === "passed")),
  }));
  return [
    ...own,
    ...(suite.suites ?? []).flatMap((child) => playwrightEntries(child, titles, rootDir, root)),
  ];
};

const relativeTo = (root: string, full: string): string => {
  const prefix = root.endsWith("/") ? root : `${root}/`;
  return full.startsWith(prefix) ? full.slice(prefix.length) : full;
};

const readResults = (root: string, path: string): ResultEntry[] => {
  const json = JSON.parse(readFileSync(join(root, path), "utf8")) as VitestReport & PlaywrightReport;
  if (json.testResults !== undefined) {
    return json.testResults.flatMap((file) =>
      file.assertionResults.map((assertion) => ({
        file: relativeTo(root, file.name),
        titles: [...assertion.ancestorTitles, assertion.title],
        passed: assertion.status === "passed",
      })),
    );
  }
  const rootDir = json.config?.rootDir ?? root;
  return (json.suites ?? []).flatMap((suite) => playwrightEntries(suite, [], rootDir, root));
};

const scopeOf = (path: string): RegExp => {
  if (path.includes("e2e")) return /\.e2e\.ts$/;
  if (path.includes("selftest")) return /^tools\/.*\.test\.ts$/;
  return /^src\/.*\.test\.tsx?$/;
};

const resultFailures = (root: string, resultsPath: string, tests: readonly DeclaredTest[]): Failures => {
  if (!existsSync(join(root, resultsPath))) return [`${resultsPath} does not exist; the tests did not run`];
  const results = readResults(root, resultsPath);
  const scope = scopeOf(resultsPath);
  return tests
    .filter((test) => scope.test(test.file))
    .filter((test) => {
      const matching = results.filter(
        (entry) => entry.file === test.file && entry.titles.includes(test.name),
      );
      return matching.length === 0 || matching.some((entry) => !entry.passed);
    })
    .map((test) => `${test.id} "${test.name}" in ${test.file} did not run and pass in ${resultsPath}`);
};

const option = (args: readonly string[], name: string): string | undefined => {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
};

export const invariantsCovered: Check = {
  id: "invariants-covered",
  run: ({ root, args }: Context) => {
    const rows = owned(root);
    const failures: Failures = [];
    const allTests: DeclaredTest[] = [];
    for (const row of rows) {
      const tests = declaredTests(root, row.owner).filter((test) => test.id === row.id);
      allTests.push(...tests);
      if (tests.length === 0)
        failures.push(`${row.id} is owned by ${row.owner} but no test name starts with ${row.id}`);
    }
    const resultsPath = option(args, "--results");
    if (resultsPath !== undefined) {
      const unique = new Map(allTests.map((test) => [`${test.file}:${test.name}`, test]));
      failures.push(...resultFailures(root, resultsPath, [...unique.values()]));
    }
    return failures;
  },
};

export const invariantKind: Check = {
  id: "invariant-kind",
  run: ({ root }) =>
    owned(root)
      .filter(
        (row) =>
          !declaredTests(root, row.owner).some((test) => test.id === row.id && kindMatches(row.kind, test)),
      )
      .map((row) => `${row.id} needs a ${row.kind} test in ${row.owner}`),
};

export const touchedInvariants = (root: string, changed: readonly string[]): string[] =>
  [
    ...new Set(
      ownerships(root)
        .filter((row) => changed.some((file) => file === row.owner || file.startsWith(`${row.owner}/`)))
        .map((row) => row.id),
    ),
  ].sort();
