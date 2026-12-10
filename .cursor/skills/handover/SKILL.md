---
name: code-handover
description: Hand a codebase that follows the shipyard rules over to another coding agent, such as Claude Code, Codex, Gemini CLI, Cursor, Copilot or Antigravity. Checks that AGENTS.md is the single source of truth, adds the pointer file the target agent reads, transfers branch ownership, and prints a brief to paste into the target agent. Use when the user wants to switch agents or let another agent continue the work.
argument-hint: "[target-agent]"
disable-model-invocation: true
---

# Hand over to another agent

Arguments: $ARGUMENTS

The rules being handed over are the ones in `AGENTS.md` of the current repository. This skill moves work between agents without moving any rule out of `AGENTS.md`.

## 1. Collect the inputs

Ask only for inputs that are missing, in one message.

| Input | Source | Default |
| --- | --- | --- |
| Target agent | The arguments, otherwise ask | None. Do not continue without it. |
| What moves | Ask | Every branch the current agent owns |

## 2. Check portability (read-only)

Report each row as pass or fail, with the file path and the fix.

| Check | Passes when |
| --- | --- |
| Single source | `AGENTS.md` exists at the root and holds every agent instruction, including the hard rules and the multi-agent rules. |
| Pointer files | Every agent-specific file (`CLAUDE.md`, `GEMINI.md` and similar) only points to `AGENTS.md` or is a symlink to it. |
| Neutral skills | Skills and rules live in a tool-neutral folder, such as `.agents/`, and agent folders reach them by symlink or a small generated adapter. |
| Neutral gates | No lint, test or CI step depends on a particular agent. |
| Working rules | `AGENTS.md` holds the CodeGraph-first rule and the empirical-answers rule. |
| Ownership record | A record shows which agent owns which branch and feature folder. |
| Clean state | Every branch that moves has no uncommitted changes and is pushed. |
| Gates | Every gate passes on each branch that moves. |

If a pointer file holds unique content, show it to the user and ask before moving it into `AGENTS.md`. Stop if any other row fails and the user does not want it fixed first.

## 3. Make the repository readable by the target agent

1. If the target agent reads `AGENTS.md` natively, add nothing.
2. Otherwise, create the file it reads with a single pointer line: `Read AGENTS.md. It is the single source of truth.` Claude Code reads `CLAUDE.md`. Gemini CLI reads `GEMINI.md`. For any other agent, check its documentation. Do not guess a file name.
3. If the target agent loads skills from its own folder, expose the tool-neutral skills folder there by symlink. Do not copy skills.
4. Commit these files on a branch named `<current-agent>/agent-portability` and open one PR for it. Never commit to the default branch.

## 4. Transfer branch ownership

For each branch that moves:

1. Commit and push any remaining work on it. Do not open a PR for partial work.
2. If the branch has no open PR, rename it from `<current-agent>/<feature-folder>` to `<target-agent>/<feature-folder>` and push the new name. Ask the user before deleting the old remote branch.
3. If the branch has an open PR, keep its name.
4. Update the ownership record so the target agent is the only owner. The current agent stops committing to the branch.

## 5. Print the handover brief

Print the brief in the chat, ready to paste into the target agent. Do not write it to a file. It contains:

- the repository and its default branch;
- the instruction to run the `onboard` skill first, or to read `AGENTS.md` and its rules map if the target agent does not have the skill;
- the CI level recorded in `AGENTS.md`, and the command that runs every gate of that level;
- each branch now owned by the target agent, with its feature folder, the gates passed, the invariants verified and what is left to do;
- open questions the user has not answered;
- what this handover did not check.

Report progress by gates passed and invariants verified. Never by lines of code, diff size or file counts.

## 6. Stop

Do no further work in the repository after the brief.
