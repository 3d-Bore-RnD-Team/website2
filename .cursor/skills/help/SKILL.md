---
name: help
description: List the shipyard skills and say which one fits. Use when the user asks what shipyard can do or which shipyard command to run.
---

# shipyard skills

Show the user this table, then recommend exactly one skill, using the first row that matches. Prefer the user request over the directory when they conflict.

| Signal | Recommend |
| --- | --- |
| User says install this skill, pastes `github.com/Astro-Reza/shipyard`, or asks to add shipyard to their agent | `install` |
| User asks about USP, interdisciplinary join, continuity, scaling, R&D portfolio pick, prototype readiness or a competition submission | `winning-product` |
| User asks about UI polish, spacing, typography, contrast, optical alignment, motion or mathematical front-end review | `frontend-review` |
| Has an `AGENTS.md` with a rules map | `onboard` |
| Holds a repository with source code | `existing` |
| Anything else | `initial` |

The skills:

| Skill | Claude Code command | Use it when | About |
| --- | --- | --- | --- |
| `initial` | `/shipyard:initial [figma-url] [lite\|full\|professional]` | You are starting a new project from a Figma design. | Collects missing inputs, then runs the initial build prompt. |
| `existing` | `/shipyard:existing [lite\|full\|professional] [focus area]` | You already have a repository and want an audit and a ranked plan. | Audits the repo against a CI level and waits for approval before changes. |
| `pr-review` | `/shipyard:pr-review [pr-number \| setup]` | You want a PR reviewed, or the AI review job added to CI. | Runs or installs the verification-layer PR review. |
| `handover` | `/shipyard:handover [target-agent]` | You want another coding agent to continue the work. | Makes the repo agent-portable and prints a handover brief. |
| `onboard` | `/shipyard:onboard [feature-folder or branch]` | You are an agent arriving in a codebase built with this workflow. | Indexes the code, maps rules to gates, and reports ownership. |
| `winning-product` | `/shipyard:winning-product [document] [continuity\|scaling\|usp\|intersection\|full]` | You need to decide which R&D idea, prototype or product line is worth scaling next. | Scores winning points, USP, interdisciplinary intersection, continuity and scaling from the documents. |
| `frontend-review` | `/shipyard:frontend-review [path] [layout\|type\|optical\|color\|motion\|full] [review\|apply]` | A page or component looks slightly off, or you want math-based UI polish. | Reviews spacing, radius, type, color, hit targets and motion against numeric contracts. |
| `install` | `/shipyard:install [repo-url] [cursor\|claude\|all] [global\|project\|full]` | You pasted the shipyard repo link or said install this skill. | Installs leaf skills (flat names) for Cursor or Claude Code and verifies. |
| `help` | `/shipyard:help` | You want this list. | Lists the skills and recommends one. |

Agents other than Claude Code invoke skills their own way. Use the skill name in the first column.
