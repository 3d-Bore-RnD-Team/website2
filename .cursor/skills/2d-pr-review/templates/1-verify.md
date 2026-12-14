# Verification layer

Run on every pull request after all mechanical gates pass. The result is advisory; it is not a required check. Read the `invariants-touched` list from the job summary, the pull request description, the diff, the invariants in [SDD_PATH] and the design frames the change claims to implement.

Output exactly this JSON. The check fails if any boolean is false or `bugs` is not empty.

```json
{
  "goal_restated": "<the stated goal in one sentence>",
  "goal_delivered": true,
  "nothing_beyond_goal": true,
  "invariants_touched": ["INV-E1"],
  "invariants_tested": true,
  "states_covered": true,
  "states_added_and_flagged": ["empty", "loading", "error"],
  "design_reuse": true,
  "scope": "feature | refactor | gate",
  "scope_complete": true,
  "gates_weakened": false,
  "bugs": [{ "file": "", "line": 0, "issue": "" }]
}
```

## How to judge
- `goal_delivered`: the diff does what the description says, all of it.
- `nothing_beyond_goal`: no unrelated changes ride along.
- `invariants_touched`: every INV id whose rule the diff can affect. Each needs a test whose name starts with that id.
- `states_covered`: every state in the design frames is present, plus empty, loading and error.
- `design_reuse`: no new component duplicates one in [DESIGN_SYSTEM_PATH], and no literal design values appear.
- `scope_complete`: a whole feature, one refactor, or one gate. Not partial work.
- `gates_weakened`: any relaxed lint, type, test or CI setting.
- `bugs`: only concrete, located defects. Each `issue` states the input and the wrong result it produces, in one plain sentence. No "might", "could" or "consider"; a defect that cannot be shown is left out.
