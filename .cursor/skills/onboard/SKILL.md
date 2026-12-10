---
name: onboard
description: Get a newly arrived coding agent up to speed on a codebase built with the shipyard workflow. Indexes the code with CodeGraph, reads AGENTS.md and its rules map, confirms how each rule is enforced, runs every gate once, and reports what the agent owns before it writes any code. Use when an agent starts work in such a codebase for the first time, or after a handover.
argument-hint: "[feature-folder or branch]"
---

# Onboard to a shipyard codebase

Arguments: $ARGUMENTS

This skill is read-only. Do not edit tracked files, commit or create branches while running it. The CodeGraph index is the only thing it may create.

Every statement in your report rests on something you observed in this session: a file you read, a CodeGraph result or a command output. Anything you could not observe is marked "not verified".

## 1. Index the code

1. If there is no `.codegraph/` directory at the root, run `codegraph init`.
2. If the `codegraph` command is not installed, ask the user to install it. Continue with standard search only if the user declines, and say so in the report.
3. From here on, query CodeGraph before using grep, find or file reads to locate code.

## 2. Read the contract

Read these in order. Note any that are missing.

1. `AGENTS.md`, including its rules map and the CI level recorded at its top. If no level is recorded, report it as missing.
2. The ownership record that `AGENTS.md` names.
3. The documents `AGENTS.md` links to: PRD, DESIGN.md, SDD with its invariants, TSD.

If `AGENTS.md` is missing, stop and tell the user the codebase is not set up for this workflow.

## 3. Map every rule to its enforcement

Build one table covering every hard rule, working rule and multi-agent rule in `AGENTS.md`.

| Rule | Enforced by | Where | Command that checks it |
| --- | --- | --- | --- |
| One folder per feature | e.g. lint rule `<id>` | e.g. `eslint.config.js` | e.g. `pnpm lint` |

- Copy rows from the rules map in `AGENTS.md` when it has one. Confirm each "Where" path exists, and confirm the mechanism is there, such as the lint rule or the CI job, by reading its config or querying CodeGraph.
- For a rule with no mechanism, write `prose only` in "Enforced by". If the CI level leaves its gate out, add the level that adds it.
- For a mechanism the map names but the codebase does not contain, write `missing` in "Where".

## 4. Run the gates once

Run every gate command from the table on the branch you will work on, or on the default branch if you have none. Record each as pass or fail, with the output of any failure. Do not fix failures.

## 5. Confirm what you own

From the ownership record and the arguments:

- the branch and feature folder assigned to you, or `none`;
- the folders other agents own right now, which you must not touch.

If nothing is assigned to you, stay read-only until the user or orchestrator assigns work.

## 6. Report and stop

Give the user:

1. The CI level, and the rules table from step 3.
2. The gate results from step 4.
3. Your assignment from step 5.
4. Every `missing` entry, and every `prose only` entry that the recorded level should enforce, as candidates for a new gate.
5. What you did not read or run.

Then wait for instructions.
