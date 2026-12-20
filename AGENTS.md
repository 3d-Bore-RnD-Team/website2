# AGENTS.md

CI level: **professional**.

`CLAUDE.md` and `GEMINI.md` symlink here. `.claude/rules` and `.agent/rules` symlink to `.agents/rules`.

## Read first

1. `docs/PRD.md` for behavior. Do not invent behavior it does not describe. Ask, or mark an assumption.
2. `docs/PDD.md` for structure and section `7a` invariants. `docs/TSD.md` for data model and hosting when needed.
3. During the foundation phase, work locally on `main`, make small conventional commits, and push frequently.
   Run focused checks for changed code; use `pnpm gate:fast` when validating the whole baseline.
4. Web Design V2: Figma `lXFeH5NkApDTFkN1VTMF9Q`, page `503:884`.

Hard rules (imports, comments, tokens, timers, feature shape, ownership, PR body, deps reasons) are enforced by `pnpm gate`. Do not restate them. Fix from the gate failure message.

## Current phase

**Foundation phase (local-first).** Direct commits and pushes to `main` are the default so the core product
can evolve quickly. Pull requests and ownership branches are optional when parallel work or review is useful.
Do not re-enable mandatory PRs or required status checks until the owner explicitly ends this phase.

Marketing from Web Design V2 first. Admin, order tracking, consent-gated portfolio and `/buat` wait until those screens are confirmed. Materials on the site: PLA, PETG, TPU; show PLA+ and Silk PLA as unconfirmed; do not copy ABS or ASA spool labels.

`design/tokens.json` holds placeholder ink and paper so the token gate can run. Replace when Figma Inspect or Brand Guidelines is readable.

## Multi-agent

1. Use `main` for normal foundation work. Pull before editing and push cohesive, tested commits frequently.
2. Use `<owner>/<topic>` branches only when agents work in parallel or the owner requests review.
3. On a shared branch, follow `ownership.json`; two agents never edit the same area concurrently.
4. If a pull request is used, keep it to one coherent feature, refactor, or gate change and pass `pnpm gate`.

## Working norms

If `.codegraph/` is missing and `codegraph` is installed, run `codegraph init`. Prefer CodeGraph before grep. If `codegraph` is missing, ask, then use ripgrep and say so.

Claims about code or fixes cite a command output, test result, or path:line from this session. Otherwise label them `not verified`.

## Machine sources

| Concern            | File                               |
| ------------------ | ---------------------------------- |
| Dependency reasons | `gates/dependency-reasons.json`    |
| Gate catalogue ids | `gates/catalogue.json`             |
| Corrections        | `gates/corrections.json`           |
| Ownership paths    | `ownership.json`                   |
| PR headings        | `.github/pull_request_template.md` |

When adding a package, add its reason to `gates/dependency-reasons.json` in the same change. Do not add markdown outside the allowlist enforced by `markdown-allowlist`.
