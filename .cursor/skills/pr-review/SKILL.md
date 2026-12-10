---
name: pr-review
description: Review a pull request in the shipyard verification-layer style, or set up the AI review job in a project's CI pipeline. Use when the user asks for this style of PR review or for the review stage to be added to CI.
argument-hint: "[pr-number | setup]"
---

# PR review

Arguments: $ARGUMENTS

Files named below live in this repository, [shipyard](https://github.com/Astro-Reza/shipyard). Find each one in this order and use the first that exists:

1. In Claude Code: `${CLAUDE_PLUGIN_ROOT}/<path>`.
2. Three folders above this `SKILL.md`: `../../../<path>`.
3. Online: `https://raw.githubusercontent.com/Astro-Reza/shipyard/main/<path>`.

1. Read `skills/pr-reviews/2d-pr-review/SKILL.md`. Its templates are in `skills/pr-reviews/2d-pr-review/templates/`.
2. Choose the mode:

| Arguments | Mode |
| --- | --- |
| `setup` | Follow "Set it up in a project" in the current repository. The review job and the PR description check belong to CI levels Full and Professional. If `AGENTS.md` records Lite, tell the user that adding them raises the level, and ask before continuing. |
| A PR number or URL | Follow "Run it by hand as the reviewer" for that PR. |
| Empty | Ask the user which PR to review, or whether to set up the job. |
