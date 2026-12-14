# AGENTS.md

CI level: **professional**.

`CLAUDE.md` and `GEMINI.md` symlink here. `.claude/rules` and `.agent/rules` symlink to `.agents/rules`.

## Read first

1. `docs/PRD.md` for behavior. Do not invent behavior it does not describe. Ask, or mark an assumption.
2. `docs/PDD.md` for structure and section `7a` invariants. `docs/TSD.md` for data model and hosting when needed.
3. Run `pnpm gate` before a pull request. Prefer `pnpm gate:fast` while iterating (pre-push runs it).
4. Web Design V2: Figma `lXFeH5NkApDTFkN1VTMF9Q`, page `503:884`.

Hard rules (imports, comments, tokens, timers, feature shape, ownership, PR body, deps reasons) are enforced by `pnpm gate`. Do not restate them. Fix from the gate failure message.

## Current phase

Marketing from Web Design V2 first. Admin, order tracking, consent-gated portfolio and `/buat` wait until those screens are confirmed. Materials on the site: PLA, PETG, TPU; show PLA+ and Silk PLA as unconfirmed; do not copy ABS or ASA spool labels.

`design/tokens.json` holds placeholder ink and paper so the token gate can run. Replace when Figma Inspect or Brand Guidelines is readable.

## Multi-agent

1. Branch `<owner>/<topic>` matching one `ownership.json` entry. Never commit to `main` or a branch you do not own.
2. One branch, one PR, one owner. Delete the branch after merge. Rebase on `main` and pass `pnpm gate` before opening a PR.
3. Open a PR only for one whole feature folder, one cross-folder refactor, or one gate change.
4. Two agents never share a feature folder. A problem outside your paths is reported, not fixed.
5. Create a branch only when work is assigned.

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
