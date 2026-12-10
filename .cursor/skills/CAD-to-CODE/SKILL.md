# Skill: Map any FreeCAD parametric model to application code

Use this when you need to drive a FreeCAD `.FCStd` from Python (sliders, APIs, batch jobs, custom UIs) without guessing object names or breaking the parametric graph.

---

## Goal

For **any** parametric FreeCAD document:

1. Find **what is meant to be edited** (parameters vs. fixed geometry).
2. Find **how changes propagate** (expressions, links, placements).
3. Implement **safe headless updates**: open → write → recompute → extract → close, without damaging the user’s source file.

**Success:** Only intentional inputs change; recompute succeeds or fails with a clear reason; extracted geometry or properties match the GUI; source file unchanged unless the user explicitly saves.

---

## Prerequisites

| Item | Notes |
|------|--------|
| FreeCAD install path | Use **that** install’s `python` / `FreeCADCmd`, not system Python |
| `import FreeCAD` works | If not, extend `PATH` / `sys.path` to FreeCAD `bin` + `lib` |
| Headless workflow | Prefer `FreeCADCmd` or `import FreeCAD` without `FreeCADGui` |
| Copy-before-mutate | Open a **copy** in a temp dir unless the user wants in-place save |
| Optional index | `codegraph`, project docs, or a short `AGENTS.md` for *your* app layer |

---

## Phase 0 — Classify the document

Before reading XML, decide what kind of parametric setup you have:

| Pattern | Where parameters live | Typical risk |
|---------|------------------------|--------------|
| **VarSet / Spreadsheet** | Named cells or custom properties | Names must match exactly |
| **Sketch constraints** | Driving dimensions with expressions | Sketch failure if combos invalid |
| **Pad/Pocket length** | Property + `VarSet.foo` expression | Usually auto-updates on recompute |
| **Placement** | `Placement.Base` / rotation | May be **plain values**, not expressions |
| **Link / external** | Other files | Path breaks when copied |
| **PartDesign Body** | Tip feature defines solid | Wrong `Shape` if tip invalid |

**Output:** one sentence: “Parameters are in X; displayed solids are bodies Y, Z; GUI tip vs. what we should mesh.”

---

## Phase 1 — Inventory without the GUI

### 1.1 FCStd structure

`.FCStd` is a ZIP. Key members:

- `Document.xml` — objects, properties, expression engine, dependency hints  
- `GuiDocument.xml` — view state (usually ignore for automation)  
- `*.brp` — cached B-rep (regenerated on recompute)

### 1.2 Parse `Document.xml` systematically

Search and list:

1. **Parameter containers**  
   - `App::VarSet`, `Spreadsheet::Sheet`, sometimes custom objects with length/angle properties  

2. **Bodies / parts to show or export**  
   - `PartDesign::Body`, `Part::Feature`, compounds  
   - Note `Label` vs internal `Name` (`Name` is what `getObject()` uses)  

3. **Expression bindings**  
   - `Expression path="…" expression="…"`  
   - Build a table: *target property* ← *formula*  

4. **Placements that might need code**  
   - `PropertyPlacement` with numeric `Pz` (etc.) **and no** matching expression on that path  
   - These are top candidates for “app must sync manually” (like lid height = box height)  

5. **Dependencies**  
   - `ObjectDeps`, expression references  
   - Tells you what breaks if a parameter disappears or renames  

**Deliverable:**  
`parameters.csv` (mental or real): `key | type | default | referenced_by | app_writable?`  
`solids.csv`: `object_name | label | role (display/export) | shape_source (Body.Shape / Tip / fuse)`

---

## Phase 2 — Headless ground truth

Use the **same Python** you’ll use in production:

```text
open document → recompute() → for each candidate object: State, Shape null?, BoundBox
```

Record:

- Which objects are **Invalid / Error** on clean open  
- Which shapes you will **tessellate or export** (usually finished bodies, not every sketch)  
- Parameter readout: `getattr(var_object, "property_name")` or spreadsheet cells  
- After a **test change** of one parameter: what moved, what didn’t (placement vs. expression)

**Deliverable:** confirmed **write API**: object name + attribute list the app is allowed to set.

---

## Phase 3 — Separate “parameters” from “derived”

| Writable by app | Usually derived (do not set in code) |
|-----------------|--------------------------------------|
| VarSet / spreadsheet driving values | Pad length if already `VarSet.x` |
| Placements **without** expressions | Sketch geometry, constraint values with expressions |
| Enumeration / bool design flags | Feature order, tip, suppressed features (unless spec says so) |

**Rule:** If `Document.xml` already has `expression="VarSet.foo"` on a property, set **`foo` only**, not the downstream property.

**Exception:** Documented “plain placement” or legacy files where critical sync is **not** in the expression engine—discover by diff: change VarSet in headless script, recompute, see if placement still wrong → app must set placement.

---

## Phase 4 — Map model → code architecture

Generic layering (adapt names to any project):

```
parameters.py     # metadata: keys, ranges, units, groups, envelope math, guards
model.py          # FreeCAD session: open copy, write, recompute, extract, cache
view.py           # mesh/STEP/PNG; no FreeCAD types in UI if you can help it
app.py / UI       # debounced inputs → model.rebuild(values)
```

**Mapping checklist:**

- [ ] One enum/tuple of **parameter keys** ↔ FC properties  
- [ ] **Object name constants** for each exported solid (not labels)  
- [ ] **Derived readouts** computed in Python only if not in FC (outer size, mass, etc.)  
- [ ] **Pre-recompute guards** for sketch-feasibility (cheap)  
- [ ] **Post-recompute validation** (State, null shape; avoid expensive `isValid()` on full solid every frame)  

---

## Phase 5 — Implement rebuild loop

Standard loop for **any** file:

1. Compare new values to last applied (epsilon); skip `setattr` if unchanged.  
2. Write only **writable** parameters (+ manual placements if needed).  
3. `doc.recompute()` (single thread; FC document not thread-safe).  
4. Validate (state / null shape).  
5. Extract: tessellation, `exportStep`, properties, bounding box.  
6. Cache by rounded parameter tuple if UI is interactive.

**UI:** debounce 150–300 ms; on failure, **keep last good** extract and show message.

---

## Phase 6 — Validation playbook (any project)

- [ ] Default parameters: open copy, recompute, all export objects valid  
- [ ] Single-parameter sweep: min, default, max per key  
- [ ] Pairwise nasty combos: walls thick + small inner box, etc. (project-specific guards)  
- [ ] Rename test: if user renames VarSet property in FC, app breaks predictably → document exact names  
- [ ] Source file never written unless explicit “save back” feature  
- [ ] Performance: time recompute vs. mesh separately; optimize mesh tolerance before touching FC graph  

---

## Phase 7 — Extending the file or the app

### User added a parameter in FreeCAD

1. Re-run Phase 1 grep for new property / expressions.  
2. Add to parameter metadata (range, unit, group).  
3. If it’s wired in FC, **no** feature code—only VarSet write.  
4. Update guards/envelope if it affects feasibility or displayed derived values.  

### User added a new body to display

1. Identify `Name`, confirm `Shape` after recompute.  
2. Add to extract list; mesh fusion rules (separate actors vs. compound).  

### File uses Spreadsheet instead of VarSet

- Map cell aliases (`Spreadsheet.B2` in expressions) to your key names.  
- Write via `sheet.set("B2", "100 mm")` or equivalent property API for that FC version.  

### File uses Assembly or links

- Resolve link paths on copy; may need same folder layout or path rewriting.  

---

## Anti-patterns (any FCStd integration)

- Opening with `FreeCADGui` for a server or slider app.  
- Saving working copy over the user’s master path.  
- Setting every linked property on each UI tick.  
- Full-model `Shape.isValid()` on every slider move.  
- Hardcoding **Labels** instead of **Names**.  
- Assuming all driving dimensions are expressions—always check placements.  
- Upgrading VTK/Python stacks tied to a bundled FC install without checking compatibility.  

---

## Agent execution order (generic)

1. Classify doc (Phase 0).  
2. Extract parameter + expression + placement tables from `Document.xml` (Phase 1).  
3. Confirm with headless script (Phase 2).  
4. Mark writable vs derived (Phase 3).  
5. Wire app layers (Phase 4–5).  
6. Run validation matrix (Phase 6).  
7. Document **object names, keys, and manual placement rules** in project `AGENTS.md` (file-specific appendix only—keep this skill generic).

---

## Optional one-liners for discovery

```bat
# List object types and names (headless Python)
# grep Document.xml for VarSet|Spreadsheet|Expression|PartDesign::Body
# codegraph context "FreeCAD rebuild parameter"  # if the app code is indexed
```

---

This version is **file-agnostic**: the same phases apply to enclosure boxes, brackets, ducts, or any PartDesign + VarSet/Spreadsheet model; only the tables you fill in Phase 1–3 change per project.