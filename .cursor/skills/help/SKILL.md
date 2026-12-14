---
name: help
description: List the shipyard skills and say which one fits. Use when the user asks what shipyard can do or which shipyard command to run.
---

# shipyard skills

Show the user this table, then recommend exactly one skill, using the first row that matches.

| Signal | Recommend |
| --- | --- |
| Has an `AGENTS.md` and the agent just arrived | `onboard` |
| Holds a repository with source code and wants an audit plan | `existing` |
| Wants a PR reviewed or the review job explained | `pr-review` |
| Wants another agent to continue | `handover` |
| Starting a new project from Figma | `initial` |
| Anything else | `onboard` |

| Skill | Use it when |
| --- | --- |
| `onboard` | Arriving in this codebase: map rules to gates and ownership |
| `existing` | Audit the repo against the CI level before large changes |
| `pr-review` | Review a PR or reason about the advisory review job |
| `handover` | Hand work to another coding agent |
| `initial` | Bootstrap a new project from a Figma design |
| `help` | List skills |
