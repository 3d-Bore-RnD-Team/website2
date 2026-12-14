# AGENTS.md

CI level: **professional**.

The single source of truth for every AI agent in this repository. `CLAUDE.md` and `GEMINI.md` are symlinks to this file. `.claude/rules` and `.agent/rules` are symlinks to `.agents/rules`.

## Read first

1. `docs/PRD.md` for behavior. Do not invent behavior it does not describe. Ask, or mark an assumption.
2. `docs/PDD.md` for structure. `docs/TSD.md` for the data model and hosting.
3. This file for gates. The rules map below is the list of mechanisms.
4. Web Design V2 in the Figma file `lXFeH5NkApDTFkN1VTMF9Q`, page `503:884`, for marketing screens.

## Current phase

Marketing from Web Design V2 comes first. Admin, order tracking, the consent-gated portfolio and `/buat` wait until those screens are confirmed. The material list is the PRD list: PLA, PETG and TPU, with PLA+ and Silk PLA shown as unconfirmed. The spool labels ABS and ASA are not copied into the site.

`design/tokens.json` holds placeholder ink and paper values so the token gate can run. They are not measured from Figma. Replace them when Inspect or the Brand Guidelines page is readable.

## Commands

- `pnpm gate`: every required job, in CI order. Run it before opening a pull request.
- `pnpm gate:fast`: types, lint, structure and unit tests. The pre-push hook runs it.
- `pnpm tokens`: regenerate `src/ui/tokens` from `design/tokens.json`.

CI is `.github/workflows/ci.yml`. The job graph matches the kui pipeline: `install`, `policy`, `types`, `lint`, `structure`, `gates-selftest`, `test`, `build`, `e2e`, then an advisory `review` job. `review` does not block merge. It posts a verdict when `ANTHROPIC_API_KEY` is set, and skips when it is not.

## Structure

- `src/features/<feature>`: one folder per user-visible feature. A feature never imports another feature.
- `src/server`: orders, auth, pricing and tracking later. It never imports `src/features`.
- `src/ui`: tokens and shared components. It imports neither features nor server. Both may import it.
- `src/ui/components`: shadcn/ui primitives (React). Import from pages as Astro islands.
- `src/ui/lib`: shared UI helpers such as `cn`.
- `src/ui/global.css`: the single global stylesheet (Tailwind v4, theme variables, token import).
- `components.json`: shadcn/ui config; aliases point at `src/ui/components` and `src/ui/lib`.
- `src/pages`: Astro routes. The only place that may import both `src/features` and `src/server`.

Marketing pages stay static or prerendered. React islands render as static HTML by default; add `client:*` only where interactivity is required. Keep the Vercel adapter so only `/api/**` and `/admin/**` run on the server.

The import ban is mutual between `src/features` and `src/server`. `pnpm gate:lint` runs dependency-cruiser on it.

## Working rules

CodeGraph first. On arrival, look for `.codegraph/` at the root. If it is missing, run `codegraph init`. Before grep or file reads used to find code, query CodeGraph. If `codegraph` is not installed, ask for it. Use ripgrep only after that, and say so.

Empirical answers. A claim about code, behavior, a bug or a fix cites a command and its output, a test result, or a file path with a line number from this session. Label a claim without that evidence "not verified".

## Multi-agent rules

1. One branch has one owner. The name is `<owner>/<topic>`, with further `/` segments allowed. `owner` matches an `owner` in `ownership.json`, in any case. `topic` may be that owner's registered key, the same topic plus a `-suffix` or `/suffix`, or any topic when that owner has only one entry.
2. Never commit to a branch you do not own, and never to `main`. The pre-commit hook rejects `main`.
3. Create a branch only when work is assigned.
4. Two agents never work in the same feature folder at the same time.
5. Commit on your own branch. Rebase on `main` and run `pnpm gate` before opening a pull request.
6. Open a pull request only for a whole feature folder, one cross-folder refactor, or one gate change, and only when every gate passes locally.
7. One branch yields one pull request. Delete the branch after merge.
8. A problem in a folder you do not own is reported, not fixed.
9. `ownership.json` lists each workstream, its owner and the paths it may change. The branch resolves to one entry. The `policy` job checks the diff against that entry's paths.

## Rules map

| Rule                                                                                                                     | Mechanism                                                                    | File                                             | Check                                                       |
| ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------- |
| CI level professional                                                                                                    | This heading                                                                 | `AGENTS.md`                                      | `pnpm gate:structure` (`deps-documented` reads this file)   |
| One folder per feature                                                                                                   | dependency-cruiser `feature-isolation`; structure `feature-shape`            | `tools/config/dependency-cruiser.cjs`            | `pnpm gate:lint` and `pnpm gate:structure`                  |
| Import ban between `src/features` and `src/server`                                                                       | dependency-cruiser                                                           | `tools/config/dependency-cruiser.cjs`            | `pnpm gate:lint`                                            |
| `src/ui` imports neither                                                                                                 | dependency-cruiser `ui-imports-neither`                                      | `tools/config/dependency-cruiser.cjs`            | `pnpm gate:lint`                                            |
| No comments in code                                                                                                      | ESLint `local/no-comments`; Stylelint comment rules                          | `eslint.config.mjs`, `stylelint.config.mjs`      | `pnpm gate:lint`                                            |
| No comments in YAML, JSON or dotfiles                                                                                    | structure `no-comments-config`                                               | `tools/checks/structure.ts`                      | `pnpm gate:structure`                                       |
| No unsolicited markdown                                                                                                  | structure `markdown-allowlist`                                               | `tools/checks/structure.ts`                      | `pnpm gate:structure`                                       |
| No timers, sleeps, retries or polling                                                                                    | ESLint `no-restricted-globals` and `no-restricted-syntax`                    | `eslint.config.mjs`                              | `pnpm gate:lint`                                            |
| No hardcoded colors, sizes or fonts outside tokens                                                                       | Stylelint strict values; ESLint token-values on `src` except `src/ui/tokens` | `stylelint.config.mjs`, `eslint.config.mjs`      | `pnpm gate:lint`                                            |
| Tokens match `design/tokens.json`                                                                                        | structure `tokens-fresh`                                                     | `tools/tokens/generate.ts`                       | `pnpm gate:structure`                                       |
| Strict TypeScript                                                                                                        | `astro check` and `tsc -b tools`                                             | `tsconfig.json`, `tools/tsconfig.json`           | `pnpm gate:types`                                           |
| Unit tests                                                                                                               | Vitest projects `server`, `server-db` and `features`                         | `vitest.config.ts`                               | `pnpm gate:test`                                            |
| End-to-end smoke                                                                                                         | Playwright                                                                   | `playwright.config.ts`                           | `pnpm gate:e2e`                                             |
| Terse commit subjects, no body                                                                                           | commitlint                                                                   | `tools/config/commitlint.config.mjs`             | `pnpm gate:policy` on a pull request                        |
| Branch name and ownership                                                                                                | structure policy checks                                                      | `ownership.json`, `tools/checks/policy.ts`       | `pnpm gate:policy`                                          |
| Protected `main`                                                                                                         | GitHub ruleset file; apply it in GitHub                                      | `.github/rulesets/main.json`                     | `pnpm gate:policy` (`ruleset-present`)                      |
| Pull request headings                                                                                                    | policy `pr-body`                                                             | `.github/pull_request_template.md`               | `pnpm gate:policy`                                          |
| Dependencies have a reason                                                                                               | structure `deps-documented`                                                  | this file, Dependencies                          | `pnpm gate:structure`                                       |
| A correction names a gate                                                                                                | structure `corrections-gated`                                                | `gates/corrections.json`                         | `pnpm gate:structure`                                       |
| Advisory verification                                                                                                    | `review` job                                                                 | `tools/review/run.ts`, `.agents/rules/verify.md` | CI job `review`                                             |
| Preview, staging, visual regression, release readiness, feature flags, alert ownership, rehearsed rollback, incident log | prose only until the first production promotion                              | this row                                         | the level is professional; the jobs are not in `ci.yml` yet |
| CodeGraph index                                                                                                          | prose only until `codegraph` is installed                                    | this row                                         | `codegraph init`                                            |

## Gate catalogue

| Id                   | What it checks                                                                           |
| -------------------- | ---------------------------------------------------------------------------------------- |
| `feature-shape`      | Each feature folder has an entry and a test, and features live only under `src/features` |
| `markdown-allowlist` | New markdown is limited to the files named in `tools/checks/structure.ts`                |
| `no-comments-config` | YAML, JSON and the listed dotfiles have no comments                                      |
| `agent-pointers`     | `CLAUDE.md`, `GEMINI.md`, `.claude/rules` and `.agent/rules` are symlinks                |
| `tokens-fresh`       | Generated token files match `design/tokens.json`                                         |
| `deps-documented`    | Every dependency is in the Dependencies table                                            |
| `corrections-gated`  | `gates/corrections.json` names a gate id from this catalogue, or gives a reason          |
| `invariants-covered` | Invariants declared in `docs/PDD.md` or `docs/SDD.md` section `7a` have passing tests    |
| `invariant-kind`     | Each declared invariant has a test of the declared kind                                  |
| `branch-name`        | The branch looks like `<owner>/<topic>` and resolves to one `ownership.json` entry       |
| `owned-paths`        | The diff stays inside the paths of the ownership entry that branch resolves to           |
| `ownership-disjoint` | Ownership path globs do not overlap                                                      |
| `one-pr-per-branch`  | A branch has one open pull request                                                       |
| `commit-msg`         | Commit subjects pass commitlint and have no body                                         |
| `pr-title`           | The pull request title is a non-empty line of at most 256 characters                     |
| `pr-body`            | The description has Gates passed and Invariants verified, and does not cite diff size    |
| `ruleset-present`    | When a ruleset named `main` is active, it matches `.github/rulesets/main.json`           |
| `not-main`           | Commits are not made on `main`                                                           |

## Dependencies

| Package                              | Reason                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------- |
| `astro`                              | Site framework from the TSD: static pages, server routes later            |
| `@astrojs/vercel`                    | Vercel adapter: static marketing pages, server routes for /api and /admin |
| `@neondatabase/serverless`           | Neon Postgres driver for serverless queries                               |
| `@vercel/blob`                       | Stores portfolio photos in Vercel Blob                                    |
| `sharp`                              | Strips image metadata and saves portfolio photos as WebP                  |
| `ws`                                 | WebSocket constructor for Neon pooled transactions                        |
| `drizzle-orm`                        | Typed schema and queries for the Neon database                            |
| `drizzle-kit`                        | Generates SQL migrations from the Drizzle schema                          |
| `@astrojs/check`                     | `pnpm gate:types` runs `astro check`                                      |
| `@commitlint/cli`                    | Commit subject gate                                                       |
| `@eslint/js`                         | ESLint recommended rules                                                  |
| `eslint`                             | Lint gate, including comments, timers and token literals                  |
| `typescript-eslint`                  | Strict type-aware lint                                                    |
| `prettier`                           | Format check inside `pnpm gate:lint`                                      |
| `stylelint`                          | CSS token and comment gate                                                |
| `stylelint-config-standard`          | Stylelint base rules                                                      |
| `stylelint-declaration-strict-value` | CSS properties must use tokens                                            |
| `dependency-cruiser`                 | Import ban between features and server                                    |
| `knip`                               | Unused files and dependencies fail lint                                   |
| `vitest`                             | Unit tests and the gate self-test                                         |
| `@vitest/coverage-v8`                | Coverage threshold on `src/server`                                        |
| `@playwright/test`                   | End-to-end smoke and the CI e2e job                                       |
| `lefthook`                           | pre-commit, commit-msg and pre-push hooks                                 |
| `typescript`                         | `tsc -b tools`                                                            |
| `yaml`                               | The structure gate counts YAML comments                                   |
| `zod`                                | Advisory review verdicts and server input validation                      |
| `@anthropic-ai/sdk`                  | The advisory review job                                                   |
| `@types/node`                        | Node.js types for the tools package and the server                        |
| `@types/ws`                          | Types for the Neon pool WebSocket constructor                             |
| `@electric-sql/pglite`               | In-process Postgres for server tests; CI has no Neon branch               |
| `tsx`                                | Runs seed and import scripts                                              |
| `@astrojs/react`                     | Astro React integration for shadcn/ui islands                             |
| `react`                              | React runtime for UI primitives                                           |
| `react-dom`                          | React DOM renderer for Astro islands                                      |
| `@types/react`                       | TypeScript types for React                                                |
| `@types/react-dom`                   | TypeScript types for React DOM                                            |
| `tailwindcss`                        | Tailwind CSS v4 utility engine                                            |
| `@tailwindcss/vite`                  | Vite plugin that loads Tailwind v4 in Astro                               |
| `clsx`                               | Conditional className helper used by `cn`                                 |
| `tailwind-merge`                     | Merges Tailwind classes without conflicts in `cn`                         |
| `class-variance-authority`           | Variant API for shadcn/ui primitives                                      |
| `radix-ui`                           | Accessible primitive roots used by shadcn/ui                              |
| `lucide-react`                       | Icon set used by shadcn/ui components                                     |
| `sonner`                             | Toast primitive wired as the shadcn sonner component                      |
| `tw-animate-css`                     | Animation utilities imported by the shadcn theme CSS                      |

## Documents

`docs/PRD.md`, `docs/PDD.md`, `docs/TSD.md`, `docs/learn_print.md` and `docs/changes.md` already exist. Do not add other markdown unless a deliverable requires it. `AGENTS.md` is the agent document. When a dependency is added, add its reason to the Dependencies table in the same change.
