# Changes

Sequence from a fresh checkout to a pull request. `AGENTS.md` is the rule source. This file is the order of work.

## Pull

Use Node 22 and pnpm 10.28.0. The repo is `https://github.com/3dbore/website2`.

```sh
git clone https://github.com/3dbore/website2
cd website2
git checkout main
git pull
pnpm install
```

`pnpm install` runs Lefthook. The pre-commit hook rejects commits on `main`. The commit-msg hook runs commitlint. The pre-push hook runs `pnpm gate:fast`.

## Branch

Create a branch only when the work is assigned. One branch has one owner. The name is `<owner>/<topic>`. Letters, numbers, `.`, `_` and `-` are allowed, in any case, and further `/` segments are allowed. The owner matches an `owner` in `ownership.json`. The topic can be the registered key (`claude/home`), a suffix (`claude/home-hero`, `cursor/foundation/naming`), or any words when that owner has a single entry (`cursor/relax-naming`).

```sh
git checkout main
git pull
git checkout -b cursor/relax-naming
```

Change only the paths that the resolved entry lists. `pnpm-lock.yaml` may ride along when the branch owns the `package.json` you changed. Two agents do not work in the same feature folder. A problem in a path you do not own is reported, not fixed.

`cursor/foundation` owns the tooling, `src/pages`, `src/server`, `src/ui`, and `docs/`. A feature branch such as `claude/home` or `claude/home-hero` owns `src/features/home/**`. A new owner or workstream is added to `ownership.json` on `cursor/foundation` first, because that branch owns the file. Path globs must not overlap. The new entry has to be on `main` before the other branch's pull request can resolve it.

## Edit

Read these before writing behavior:

1. `docs/PRD.md` for behavior. Do not invent behavior it does not describe. Ask, or mark an assumption.
2. `docs/PDD.md` for structure. `docs/TSD.md` for the data model and hosting.
3. `AGENTS.md` for gates.
4. Web Design V2 in Figma `lXFeH5NkApDTFkN1VTMF9Q`, page `503:884`, for marketing screens.

Marketing from Web Design V2 comes first. Admin, order tracking, the consent-gated portfolio and `/buat` wait until those screens are confirmed. Materials on the site are PLA, PETG and TPU, with PLA+ and Silk PLA unconfirmed. Do not copy the spool labels ABS and ASA. Ink and paper in `design/tokens.json` are placeholders until Inspect or the Brand Guidelines page is readable.

Where code goes:

- `src/features/<feature>` is one user-visible feature. It has `index.ts` and a test. It does not import another feature.
- `src/server` does not import `src/features`. Features do not import `src/server`.
- `src/ui` imports neither. Features and server may import it.
- `src/pages` is the only place that imports both features and server.

While editing:

- No comments in code, YAML, JSON, or the listed dotfiles.
- No timers, sleeps, retries, or polling.
- Colors, sizes, and fonts come from tokens. Change `design/tokens.json`, then run `pnpm tokens`.
- A new dependency is exact, and the same change adds its reason to the Dependencies table in `AGENTS.md`.
- A new markdown file is named in `allowedMarkdown` inside `tools/checks/structure.ts` in the same change.
- A correction is a row in `gates/corrections.json` that names a gate id from the catalogue in `AGENTS.md`.
- An invariant declared in `docs/PDD.md` section `7a` needs a passing test of the declared kind.
- A claim about code or behavior cites a command, a test, or a file and line from the session.

Open a pull request for one whole feature folder, one cross-folder refactor, or one gate change.

Commit on your own branch. The subject is at most 60 characters, lowercase, with no scope and no final period. The type is `feat`, `fix`, `refactor`, `test`, `build`, `ci`, `chore`, or `docs`. There is no body. `Co-Authored-By` and `Claude-Session` trailers are the only lines that may follow.

```sh
git commit -m "feat: add the home hero"
```

## Pull request

Rebase on `main` and run the full gate. `pnpm gate` runs types, lint, structure, the gate self-test, unit tests, the build, and end-to-end. End-to-end installs Chromium. Do not skip hooks.

```sh
git fetch origin
git rebase origin/main
pnpm gate
git push -u origin HEAD
```

One branch yields one pull request. The title is any non-empty line up to 256 characters, so a normal sentence and a conventional subject both pass. Commit subjects stay on commitlint. The description uses the headings in `.github/pull_request_template.md`:

- **Goal** — one sentence: the feature folder, refactor, or gate this pull request completes.
- **Gates passed** — the required jobs and gate ids that passed.
- **Invariants verified** — every id from the `invariants-touched` summary, and the test that verifies it. Write "none" when that summary is empty.
- **Not verified** — what no gate checked, and why.

Do not cite lines of code, files changed, or diff size. The policy job reads those headings on the pull request.

```powershell
gh pr create --title "Add the home hero" --body @"
## Goal

Add the home feature folder from Web Design V2.

## Gates passed

types, lint, structure, gates-selftest, test, build, e2e

## Invariants verified

none

## Not verified

The review job skips without ANTHROPIC_API_KEY.
"@
```

Bash uses the same title and body with a quoted heredoc: `gh pr create --title "Add the home hero" --body "$(cat <<'EOF' ... EOF)"`.

Delete the branch after it merges.
