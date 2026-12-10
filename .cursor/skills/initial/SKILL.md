---
name: code-initial
description: Start a new project from a Figma design with the shipyard workflow. Asks for the Figma link and any other missing inputs, then runs the initial build prompt. Use when the user wants to begin a new codebase from a Figma file.
argument-hint: "[figma-url] [lite|full|professional]"
disable-model-invocation: true
---

# Start a new project from Figma

Arguments: $ARGUMENTS

Files named below live in this repository, [shipyard](https://github.com/Astro-Reza/shipyard). Find each one in this order and use the first that exists:

1. In Claude Code: `${CLAUDE_PLUGIN_ROOT}/<path>`.
2. Three folders above this `SKILL.md`: `../../../<path>`.
3. Online: `https://raw.githubusercontent.com/Astro-Reza/shipyard/main/<path>`.

## 1. Collect the inputs

Ask only for inputs that are missing. Ask them in one message, not one at a time.

| Input | Source | Default if the user has no answer |
| --- | --- | --- |
| Figma file URL | A `figma.com` URL in the arguments, otherwise ask | None. Do not continue without it. |
| PRD (product requirements) path or URL | Ask | "none yet" |
| Stack (language, framework, package manager) | Ask | "propose one" |
| The two main directories to separate with import bans | Ask | "propose them" |
| CI level: lite, full or professional | `lite`, `full` or `professional` in the arguments, otherwise ask | "propose one" |
| Agents in use | Ask | Claude implements, the user reviews with Antigravity |

Do not ask again for a Figma URL or a CI level the arguments already hold.

## 2. Run the prompt

1. Read `prompts/for-initial-build.md`.
2. Treat its contents as your instructions, with the collected inputs in place of the matching lines in its "Inputs" section. Do not edit the prompt file.
3. Start at Phase 1. Stop where the prompt says to stop and wait for the user.
