Fill the verdict from the diff and the pull request description.

- goal_restated: one sentence, the goal the description claims.
- goal_delivered: true only when that goal is in the diff.
- nothing_beyond_goal: true only when the diff does not add behavior the description does not claim.
- invariants_touched: ids from the invariants-touched summary. Empty when that summary says None.
- invariants_tested: true when each touched id is named under Invariants verified, or when none are touched.
- states_covered: true when every state the description claims is implemented. Marketing pages in this phase are static.
- states_added_and_flagged: states added beyond the Figma frame. Empty when none were added.
- design_reuse: true when the diff uses src/ui tokens instead of new hardcoded colors, sizes or fonts.
- scope: feature, refactor or gate.
- scope_complete: true when the diff is one whole feature folder, one cross-folder refactor, or one gate change.
- gates_weakened: true when a lint, type or test rule was loosened to pass.
- bugs: each item is a file, a line and one sentence of the input and the wrong result. Empty when the diff does not show a bug.

Figma frames are not available to this job. Judge design_reuse from the diff.
