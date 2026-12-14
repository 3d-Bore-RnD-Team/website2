import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Check, Context } from "./context.ts";
import { invariantKind, invariantsCovered, notYetOwned, touchedInvariants } from "./invariants.ts";
import {
  branchName,
  changedFiles,
  commitMsg,
  notMain,
  onePrPerBranch,
  ownedPaths,
  ownershipDisjoint,
  prBody,
  prTitle,
  rulesetPresent,
} from "./policy.ts";
import {
  agentPointers,
  agentsMachineSources,
  correctionsGated,
  depsDocumented,
  featureShape,
  featuresOwned,
  featuresVitest,
  markdownAllowlist,
  noCommentsConfig,
  tokensFresh,
} from "./structure.ts";

const structure: readonly Check[] = [
  featureShape,
  featuresOwned,
  featuresVitest,
  markdownAllowlist,
  noCommentsConfig,
  agentPointers,
  tokensFresh,
  depsDocumented,
  correctionsGated,
  agentsMachineSources,
  invariantsCovered,
  invariantKind,
];

const policy: readonly Check[] = [
  branchName,
  ownedPaths,
  ownershipDisjoint,
  onePrPerBranch,
  commitMsg,
  prTitle,
  prBody,
  rulesetPresent,
];

const all = [...structure, ...policy, notMain];

const summary = (context: Context, text: string): void => {
  const path = context.env["GITHUB_STEP_SUMMARY"];
  if (path !== undefined) appendFileSync(path, `${text}\n`);
};

const runChecks = async (context: Context, checks: readonly Check[]): Promise<number> => {
  let failed = 0;
  for (const check of checks) {
    let failures: string[];
    try {
      failures = await check.run(context);
    } catch (error) {
      failures = [error instanceof Error ? error.message : String(error)];
    }
    if (failures.length === 0) {
      console.log(`[${check.id}] pass`);
    } else {
      failed++;
      for (const failure of failures) console.error(`[${check.id}] ${failure}`);
    }
  }
  return failed;
};

interface GateProofRecord {
  readonly id: string;
  readonly red: readonly { readonly exit: number; readonly marker: string; readonly found: boolean }[];
  readonly green: { readonly exit: number };
}

const gateReport = (context: Context): number => {
  const directory = join(context.root, "reports/gates");
  if (!existsSync(directory)) {
    console.error("[gates-selftest] reports/gates does not exist");
    return 1;
  }
  const records = readdirSync(directory)
    .filter((file) => file.endsWith(".json"))
    .map((file) => JSON.parse(readFileSync(join(directory, file), "utf8")) as GateProofRecord)
    .sort((a, b) => a.id.localeCompare(b.id));
  const lines = [
    "| Gate | Red: violation written | Green: violation removed |",
    "|---|---|---|",
    ...records.map((record) => {
      const red = record.red
        .map((run) => `exit ${String(run.exit)}, \`${run.marker}\` ${run.found ? "reported" : "missing"}`)
        .join("; ");
      return `| \`${record.id}\` | ${red} | exit ${String(record.green.exit)} |`;
    }),
  ];
  console.log(lines.join("\n"));
  summary(context, ["### Gate self-tests", "", ...lines].join("\n"));
  return 0;
};

const invariantsReport = (context: Context): number => {
  const touched = touchedInvariants(context.root, changedFiles(context));
  const pending = [...new Set(notYetOwned(context.root).map((row) => `${row.id} (${row.owner})`))];
  const text = [
    "### invariants-touched",
    "",
    touched.length === 0 ? "None." : touched.join(", "),
    "",
    "### Not yet owned",
    "",
    pending.join(", "),
  ].join("\n");
  console.log(text);
  summary(context, text);
  mkdirSync(join(context.root, "reports"), { recursive: true });
  writeFileSync(join(context.root, "reports/invariants-touched.txt"), `${touched.join("\n")}\n`);
  return 0;
};

const main = async (): Promise<number> => {
  const [command = "structure", ...args] = process.argv.slice(2);
  const context: Context = { root: process.cwd(), env: process.env, args };
  if (command === "structure") return runChecks(context, structure);
  if (command === "policy") return runChecks(context, policy);
  if (command === "gate-report") return gateReport(context);
  if (command === "invariants-touched") return invariantsReport(context);
  const check = all.find((candidate) => candidate.id === command);
  if (check === undefined) {
    console.error(`unknown check ${command}`);
    return 2;
  }
  return runChecks(context, [check]);
};

process.exitCode = (await main()) === 0 ? 0 : 1;
