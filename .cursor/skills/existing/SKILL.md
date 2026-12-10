---
name: code-existing
description: Audit and improve the current repository with the shipyard workflow. Runs the existing code prompt, starting with a read-only audit and a ranked plan. Use when the user wants an existing codebase brought under these rules.
argument-hint: "[lite|full|professional] [focus area]"
disable-model-invocation: true
---

# Improve an existing repository

Arguments: $ARGUMENTS

Files named below live in this repository, [shipyard](https://github.com/Astro-Reza/shipyard). Find each one in this order and use the first that exists:

1. In Claude Code: `${CLAUDE_PLUGIN_ROOT}/<path>`.
2. Three folders above this `SKILL.md`: `../../../<path>`.
3. Online: `https://raw.githubusercontent.com/Astro-Reza/shipyard/main/<path>`.

1. Read `prompts/for-existing-code.md`.
2. Treat its contents as your instructions for the current working directory. Do not edit the prompt file.
3. If the arguments hold `lite`, `full` or `professional`, use it as the target CI level. Otherwise ask for it, with "propose one" as the default.
4. If the arguments name a focus area, still audit every layer and rank every change by leverage, as the prompt says. Mark the changes that fall in the focus area.
5. Start at Phase 1. Make no changes before the user approves the Phase 2 plan.
