---
name: winning-product
description: Analyze a product, R&D prototype or competition submission from its documents and name what makes it strong. Grades problem fit, unique selling point, evidence, interdisciplinary integration, continuity, and scaling availability. Use when choosing what to build next, checking whether a prototype can scale, or asking why a project won and what its USP is.
argument-hint: "[document-path-or-url] [focus: continuity|scaling|usp|intersection|full]"
---

# Analyze a winning product

Arguments: $ARGUMENTS

This skill is read-only for the product under review. Do not edit the product's files, invent metrics, or invent awards. Every claim rests on something in the supplied documents, demos or results. Anything you cannot observe is marked "not verified".

## 1. Collect the inputs

Ask only for inputs that are missing, in one message.

| Input | Source | Default |
| --- | --- | --- |
| Product or submission documents | Paths, URLs or attachments in the arguments or chat | None. Do not continue without at least one document. |
| Competition or award name | Named in the documents, otherwise ask | "not stated" |
| Focus | `continuity`, `scaling`, `usp`, `intersection` or `full` in the arguments | `full` |
| Comparison target | Ask only if the user wants a head-to-head | "none" |

Read every supplied document before scoring. Prefer the submission paper, pitch deck, results table and roadmap over marketing blurbs.

## 2. Extract the product facts

Write one short fact block. Use only what the documents state.

| Field | What to record |
| --- | --- |
| Product name | Exact name used in the submission |
| Team / org | As stated |
| Competition | Full name and year if present |
| Award or result | Exact award title, rank or "result not stated" |
| Problem | The pain the product claims to solve, in one sentence |
| Solution | What was built, in one sentence |
| Users | Who acts on the output under competition conditions |
| Disciplines | Named fields the product joins, such as physiology, AI/ML, orbital engineering or finance |
| Proof | Numbers, trials, demos or external datasets cited |
| Next steps | Roadmap, limitations or expansion named in the documents |

If a field is missing, write `not stated`. Do not fill gaps from general knowledge.

## 3. Name the winning points

List three to seven winning points. A winning point is a concrete advantage a judge can verify from the submission, not a slogan.

For each point use this shape:

| Winning point | Why it scores | Evidence in the documents |
| --- | --- | --- |
| Short name | One sentence | Quote, table, figure or section reference |

Score a point only when the documents show at least one of these:

1. **Closed gap.** The work removes a blocker competitors leave open, such as missing track access, fragmented tools, or expert-only analysis.
2. **End-to-end chain.** Analysis reaches the person who must act, such as a driver interface, investor dashboard or decision workflow.
3. **Hybrid method.** Weak real data is paired with a controlled method, or engineering outputs are paired with financial outputs, and the trade-off is shown.
4. **Interdisciplinary intersection.** Two or more fields are joined so the output needs every field; removing one field breaks the product claim.
5. **Measured lift.** Before/after or baseline/treatment numbers appear for the claim that matters to the award.
6. **Reuse of prior assets.** Earlier seasons, prior awards, open datasets or published methods are reused on purpose.
7. **Local stakes.** The case is tied to a concrete regional or national decision, not only a generic market slide.
8. **Judge-readable interface.** Under time pressure, a non-expert can act on the output without reading the full paper.

Mark any point that lacks document evidence as a hypothesis, not a winning point.

## 4. State the unique selling point

Write exactly one USP in this form:

> For [user] who [problem], [product] is the only option in this field that [differentiator], because [proof].

Rules:

- One differentiator only. If several compete, pick the one the award criteria and evidence both support.
- The differentiator must be falsifiable from the documents.
- If the documents do not support a single USP, say so and list the top two candidates with evidence weight.

## 5. Grade the product

Grade every dimension below unless the focus argument limits the set:

| Focus | Grade these |
| --- | --- |
| `full` | All six dimensions |
| `usp` | Problem fit, USP strength, Evidence |
| `intersection` | Interdisciplinary integration, plus Problem fit and USP strength |
| `continuity` | Continuity, plus Evidence |
| `scaling` | Scaling availability, plus Continuity |

Use whole-number scores only.

| Score | Meaning |
| --- | --- |
| 5 | Explicit, specific and backed by artifacts a later team can run |
| 4 | Clear and mostly evidenced; one gap left |
| 3 | Stated, but thin on method, owners or numbers |
| 2 | Implied only |
| 1 | Missing or contradicted |

### 5.1 Problem fit (1-5)

| Score when |
| --- |
| 5 | Named user, named constraint, and why existing options fail |
| 3 | Problem is clear, constraint or failed alternatives are vague |
| 1 | Problem is generic or absent |

### 5.2 USP strength (1-5)

| Score when |
| --- |
| 5 | One differentiator, tied to the award criteria, with proof |
| 3 | Differentiator exists but overlaps common practice or lacks proof |
| 1 | No clear differentiator |

### 5.3 Evidence (1-5)

| Score when |
| --- |
| 5 | Comparable runs, tables or external datasets support the main claim |
| 3 | Demo or qualitative feedback only |
| 1 | Claims without observations |

### 5.4 Interdisciplinary integration (1-5)

Interdisciplinary integration means the product creates value at the intersection of named fields, not by stacking unrelated features.

First list the disciplines the documents name. Then award points for each item that the documents show. Cap at 5.

| Item | Award |
| --- | --- |
| At least two named disciplines appear in the solution, not only in the pitch | +1 |
| An output or decision requires inputs from every named discipline | +1 |
| Removing any one discipline falsifies the main product claim | +1 |
| The join is shown as a workflow, model chain or interface, not only as a word list | +1 |
| The documents state what single-discipline tools miss that this intersection supplies | +1 |

Write the intersection in this form before the score:

> [Discipline A] × [Discipline B] (× [Discipline C]…) → [joint output]

Reject a high score when disciplines are only listed as team majors, buzzwords or separate demos that never feed one output.

### 5.5 Continuity (1-5)

Continuity means the project can continue after the competition without starting from zero.

Award points for each item that the documents show. Cap at 5.

| Item | Award |
| --- | --- |
| Prior season, prior award or prior codebase reused | +1 |
| Methods, data or hardware that survive the event | +1 |
| Public or handoff-ready artifacts named (repo, dataset, module boundaries) | +1 |
| Limitations and next experiments written down | +1 |
| Another team could resume from the documents without the original authors present | +1 |

### 5.6 Scaling availability (1-5)

Scaling availability means the product has a path to wider use, more users or a larger system.

Award points for each item that the documents show. Cap at 5.

| Item | Award |
| --- | --- |
| Phased roadmap with a defined MVP and later phases | +1 |
| Modular split so one layer can grow without rewriting all layers | +1 |
| Effort, cost or staffing estimate for later phases | +1 |
| External dependencies named with a plan to obtain them | +1 |
| Wider audience or commercial path stated beyond the contest judges | +1 |

## 6. Reference patterns from known wins

Use these only as comparison lenses. Do not force a product to match them. Do not copy personal contact details from any reference document into the report.

### Pattern A — on-track intelligence with continuity

Drawn from BataviaAI / Batavia Gasoline Team at Shell Eco-marathon APME 2025 (Data and Telemetry).

| Lens | What strong looks like |
| --- | --- |
| Closed gap | Strategy work continues when physical track time and budget are scarce |
| Hybrid method | Controlled heuristic dataset plus real on-board computer telemetry, with the trade-off shown |
| End-to-end chain | Model output reaches the driver through a simple real-time interface |
| Measured lift | Side-by-side runs report efficiency or lap change against a no-AI baseline |
| Continuity | Multi-year telemetry, earlier award assets and open method artifacts feed the new season |
| Scaling seed | More seasons of data, sensor upgrades or method fusion are named as next work |

### Pattern B — investable simulation with scaling first

Drawn from Orbit-Link / Palatine Orbit-Link Team at Indonesia Aerospace Hackathon 2026.

| Lens | What strong looks like |
| --- | --- |
| Closed gap | Technical design and financial feasibility sit in one workflow instead of siloed tools |
| Intersection | Orbital / link engineering × techno-economics → coverage, CapEx/OpEx, NPV and cost-per-user in one scenario |
| Hybrid method | Physical link and coverage modeling feed CapEx, OpEx, NPV and cost-per-user outputs |
| End-to-end chain | A Define → Model → Judge path a non-specialist can run by scenario |
| Measured lift | Feasibility rests on stated models, datasets and worked financial outputs |
| Continuity | Open data sources and modular subsystems keep the core usable after the hackathon |
| Scaling seed | Lifecycle phases, effort modeling and live-data or hardware-in-the-loop expansion are explicit |

### Pattern C — crew safety at a physiology × AI × Mars-data join

Drawn from TAPAK (NASA Space Apps Global Nominee): https://tapak-two.vercel.app/ and https://github.com/Astro-Reza/tapak

| Lens | What strong looks like |
| --- | --- |
| Closed gap | Earth walking equations and best/worst link checks fail under suited Mars EVA conditions |
| Intersection | Physiology / biomechanics × AI/ML × Mars mission data → route cost, oxygen, radiation, link outage and GO/CAUTION/NO-GO |
| Hybrid method | Damon walking policy and surrogate costs feed a stochastic route planner that also reads NASA terrain, weather and dose layers |
| End-to-end chain | Plan → map → field/comms checks → explained verdict a crew can act on |
| Measured lift | Demo route reports distance, oxygen, walk-back margin, dose and outage numbers against mission limits |
| Continuity | Named models and NASA datasets remain usable after the hackathon |
| Scaling seed | Surrogate costs, more sites or live telemetry can extend the same join without rewriting the verdict logic |

When the focus is `continuity`, `scaling` or `intersection`, say which pattern items the product hits or misses.

## 7. Report and stop

Give the user:

1. The fact block from step 2.
2. The winning-point table from step 3.
3. The single USP from step 4.
4. The grade table for the selected dimensions, each with a one-line reason.
5. The intersection line from step 5.4 when that dimension was graded, plus a verdict: `intersection hard`, `intersection partial`, or `intersection cosmetic`.
6. A continuity verdict: `ready to continue`, `continue with gaps`, or `event-only`.
7. A scaling verdict: `scale path clear`, `scale path partial`, or `scale path missing`.
8. The top three actions that would raise continuity, scaling or interdisciplinary integration by at least one point each.
9. What you did not read or could not verify.

Do not rewrite the product. Do not create new repository files unless the user asks for a written report file.
