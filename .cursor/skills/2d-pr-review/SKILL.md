---
name: 2d-pr-review
description: Set up or run the AI review stage of a CI/CD pipeline, copied from the kui repository. The reviewer runs on every pull request after all mechanical gates pass, judges the change against a fixed checklist, returns one JSON verdict and posts it as a PR comment. Use it when adding a review job to a project's pipeline, when writing the review checklist or PR template, or when asked to review a pull request in this style.
---

# PR review

The review stage is the last layer of the pipeline. Mechanical gates (types, lint, structure, tests, build, e2e, policy) decide what a machine can decide. The reviewer judges only what they cannot: whether the change does what it says, nothing more, and without breaking invariants.

Source: `.github/workflows/ci.yml`, `tools/review/run.ts`, `.agents/rules/verify.md`, `.github/pull_request_template.md` and TSD sections 8 and 9 in [Astro-Reza/kui](https://github.com/Astro-Reza/kui).

## The nine CI jobs

The pipeline is nine jobs. The first eight are mechanical gates; the ninth is the reviewer. In shipyard-style projects each gate maps to a `pnpm gate:*` script that delegates to `node tools/checks/run.ts`; copy [templates/0-ci-jobs.yml](templates/0-ci-jobs.yml) for the full workflow.

| # | Job (id) | Command(s) | What it verifies |
| --- | --- | --- | --- |
| 1 | Policy (`policy`) | `node tools/checks/run.ts invariants-touched` then `pnpm gate:policy` (env `GITHUB_TOKEN`) | Runs on `pull_request` events only, with full git history (`fetch-depth: 0`) checked out at the PR head SHA. Checks touched invariants and enforces repository policy rules. |
| 2 | Type Checking (`types`) | `pnpm gate:types` | Static TypeScript type safety across the codebase. |
| 3 | Linting (`lint`) | `pnpm gate:lint` | Formatting and lint rules. |
| 4 | Architecture & Structure (`structure`) | `pnpm gate:structure` | Directory layout, module boundaries and structural constraints. |
| 5 | Gate Self-Test (`gates-selftest`) | `pnpm exec playwright install --with-deps chromium`, `pnpm gate:selftest`, then `node tools/checks/run.ts gate-report` (`if: always()`) | Verifies the gate suite itself and always generates a summary report. |
| 6 | Unit & Integration Tests (`test`) | `pnpm gate:test` | The automated test suite. |
| 7 | Production Build (`build`) | `pnpm gate:build` | The application compiles cleanly. |
| 8 | End-to-End Verification (`e2e`) | `pnpm exec playwright install --with-deps chromium`, `pnpm gate:build`, `pnpm gate:e2e` | Browser-level end-to-end checks against the production build. |
| 9 | Automated PR Review (`review`) | `node tools/checks/run.ts invariants-touched`, `node tools/review/run.ts` (env `ANTHROPIC_API_KEY`, `GITHUB_TOKEN`) | Runs on `pull_request` events only, after all 8 upstream gates pass (`needs: [policy, types, lint, structure, gates-selftest, test, build, e2e]`). Checks out the full git history at the PR head SHA and posts the JSON verdict as a PR comment (`pull-requests: write`). |

## How the method works

1. **Position.** The `review` job runs only on `pull_request` events. It `needs` every other job, so it starts only after all mechanical gates pass.
2. **Advisory.** The job is not in the branch ruleset's required status checks. A failed verdict marks it red, but merging is never blocked by it. A missing API key or a changed AI provider must never stop a merge.
3. **Invariants first.** Before the reviewer runs, a script maps the changed paths to the invariants whose owner paths they touch (`invariants-touched`). It writes the ids to the job summary and to `reports/invariants-touched.txt`.
4. **Inputs.** The reviewer receives, each wrapped in its own tag: the checklist, the system design document (SDD) with the invariants, the `invariants-touched` list, the PR title, the PR description and the full diff against the base branch (`git diff origin/<base>...HEAD`).
5. **Contract.** The checklist file and the JSON schema are the contract. The model and the provider are replaceable.
6. **Output.** The reviewer returns exactly one JSON object (schema below). The script writes it to the job summary and posts it as a PR comment headed `Verification layer (advisory)`.
7. **Pass rule.** The job passes only when every boolean is `true`, `gates_weakened` is `false` and `bugs` is empty. Otherwise it exits with code 1.
8. **No verdict.** No API key, no PR event: exit 0 with a "Not run" note in the summary. A refusal or an unparsable answer: exit 1 with "No verdict".
9. **Human review last.** The human reviewer reviews only after all required gates pass, and reads the posted verdict first. The human is the only one who merges, and merges by squash only. In kui, Claude implements and REZA reviews and merges.
10. **Same-account PRs.** GitHub cannot request a review from the account that opened the PR. When the agent opens PRs under the reviewer's own account, assign the PR to the reviewer instead.

## The verdict schema

```json
{
  "goal_restated": "<the stated goal in one sentence>",
  "goal_delivered": true,
  "nothing_beyond_goal": true,
  "invariants_touched": ["INV-E1"],
  "invariants_tested": true,
  "states_covered": true,
  "states_added_and_flagged": ["empty", "loading", "error"],
  "design_reuse": true,
  "scope": "feature | refactor | gate",
  "scope_complete": true,
  "gates_weakened": false,
  "bugs": [{ "file": "", "line": 0, "issue": "" }]
}
```

| Field | True when |
| --- | --- |
| `goal_delivered` | The diff does everything the description says. |
| `nothing_beyond_goal` | No unrelated change rides along. |
| `invariants_tested` | Every id in `invariants_touched` has a test whose name starts with that id. |
| `states_covered` | Every state in the design is present, plus empty, loading and error. |
| `design_reuse` | No new component duplicates a design-system one, and no literal design values appear. |
| `scope_complete` | The PR is one whole feature, one refactor or one gate. Not partial work. |
| `gates_weakened` (must be false) | No lint, type, test or CI setting was relaxed. |
| `bugs` (must be empty) | Each entry is a located defect. `issue` states the input and the wrong result in one sentence. |

Bug rules:
- Report only defects that can be shown from the diff.
- Never write "might", "could" or "consider". A defect that cannot be shown is left out.

## Set it up in a project

Templates live in [templates/](templates/), numbered in the order you use them. Copy each to the path named below, dropping the number, and fill the placeholders.

0. Copy [templates/0-ci-jobs.yml](templates/0-ci-jobs.yml) to `.github/workflows/ci.yml`. It defines all nine jobs from the table above; adjust the setup action and job names if the project differs.
1. Copy [templates/1-verify.md](templates/1-verify.md) to the project's rules folder (kui uses `.agents/rules/verify.md`). Adjust the "How to judge" list to the project's design system and states.
2. Copy [templates/2-pull_request_template.md](templates/2-pull_request_template.md) to `.github/pull_request_template.md`.
3. Copy [templates/3-review.ts](templates/3-review.ts) to `tools/review/run.ts`. Set the paths at the top to the project's checklist, SDD and invariants report. Add `@anthropic-ai/sdk` and `zod` as dev dependencies and record why in the tech spec.
4. Add a script that writes `reports/invariants-touched.txt`: one invariant id per line, for every invariant whose owner path contains a changed file. kui reads owner paths from a table in SDD section 7a. If the project has no invariants yet, write an empty file.
5. Add the job in [templates/4-review-job.yml](templates/4-review-job.yml) to the CI workflow. Set `needs` to every required job.
6. Add the `ANTHROPIC_API_KEY` repository secret. Without it the job reports "Not run" and passes.
7. Leave `review` out of the branch ruleset's required status checks.
8. Add a policy check that fails when the PR description lacks the "Gates passed" or "Invariants verified" heading, or when "Invariants verified" omits a touched id. This check is required; the review is not.

Done when: a test PR shows the verdict as a PR comment and in the job summary, and the ruleset still lists only the mechanical jobs as required.

## Run it by hand as the reviewer

Use this when asked to review a PR in this style without CI.

1. Confirm every required gate passed. If one failed, stop and report it. Do not review.
2. Collect the inputs from step 4 of "How the method works". If the PR names design frames, read them. If they are not available, judge `states_covered` from the design document the description cites, and say so.
3. Fill the schema exactly. Every field, no extra fields.
4. Post the JSON as a PR comment headed `Verification layer (advisory)`, or return it to whoever asked.
5. Do not fix the code. Report only.

## Rules that travel with the method

- Report progress by gates passed and invariants verified. Never by lines of code, diff size or file counts.
- A gate change is its own branch and PR. `gates_weakened` exists to catch a feature PR that relaxes one.
- When the reviewer or a human corrects an agent, turn the correction into a mechanical gate where possible, so the reviewer does not have to catch it twice.
