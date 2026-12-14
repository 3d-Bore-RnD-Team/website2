---
name: install
description: Install or update shipyard skills into Claude Code, Grok, Cursor or another agent. Use when the user says install or update this skill, pastes a shipyard GitHub URL, or wants the toolkit available before running other shipyard commands.
argument-hint: "[repo-url] [claude|grok|cursor|all] [install|update] [global|project|full] [skill-name ...]"
disable-model-invocation: true
---

# Install shipyard

Arguments: $ARGUMENTS

You are onboarding an agent and a human to this toolkit. Follow every step in order. Do not skip verification.

Canonical repository:

- Repo URL: `https://github.com/Astro-Reza/shipyard`
- Default branch: `main`
- Raw base: `https://raw.githubusercontent.com/Astro-Reza/shipyard/main`

If you are not inside a checkout of this repo, load this file from the raw URL above before continuing.

**Critical rule:** Do **not** copy or clone the repository folder structure directly into the agent skills directory. This repository groups skills under nested category folders (`skills/<category>/...`). Every harness requires **flat leaf folders** at `<skills-dir>/<skill-name>/SKILL.md`. Always use the terminal commands in section 4 so each skill is arranged and ready to use.

## 1. Identify action and parse the request

First, determine whether the user is asking for an **installation** or an **update**:

| Action | When | What you do |
| --- | --- | --- |
| `install` | Initial installation, or target skill folder does not exist yet | Clone or read from checkout, then copy leaf skill folders flat into `<skills-dir>` |
| `update` | User asks to update, upgrade or sync, or target `<skills-dir>` already holds the skill | Check `<skills-dir>` and compare against the repository to apply only what changed |

**Single-skill rule:** If the user names one skill (or a subset), check, install or update **only** that skill (plus `2d-pr-review` when `pr-review` is requested). Do **not** scan the entire repository or other installed skills.

| Input | Source | Default |
| --- | --- | --- |
| Repository URL | Arguments or user message | `https://github.com/Astro-Reza/shipyard` |
| Agent surface | `claude`, `grok`, `cursor` or `all` in arguments | Detect from context; if unknown, ask once |
| Action | `install` or `update` in arguments or user message | `install` (switch to `update` if target skill already exists) |
| Install scope | `global`, `project` or `full` in arguments | `global` |
| Skill subset | Extra arguments after scope | All skills in section 3 |

Normalize any GitHub URL to `owner/repo` and branch `main` unless the user names another branch.

## 2. Harness skill directories

| Agent | Global skills directory | Project skills directory |
| --- | --- | --- |
| Grok | `~/.grok/skills/` | `<workspace>/.grok/skills/` (if supported) |
| Claude Code | `~/.claude/skills/` (or plugin marketplace) | `<workspace>/.claude/skills/` |
| Cursor | `~/.cursor/skills/` (fallback `~/.agents/skills/`) | `<workspace>/.cursor/skills/` (fallback `<workspace>/.agents/skills/`) |
| Other agents | Check the agent's documentation | Check the agent's documentation |

## 3. What gets installed

Copy one folder per skill. Each folder contains `SKILL.md`. Include step skills that entry skills depend on.

| Repo path | Install as | Type |
| --- | --- | --- |
| `skills/install/` | `install` | entry |
| `skills/help/` | `help` | entry |
| `skills/onboard/` | `onboard` | entry |
| `skills/ext/consult/cons-mckinsey/` | `cons-mckinsey` | entry |
| `skills/ext/consult/cons-sale/` | `cons-sale` | entry |
| `skills/project-planning-and-control/ppc-cam/` | `ppc-cam` | entry |
| `skills/project-planning-and-control/ppc-techdata/` | `ppc-techdata` | entry |
| `skills/project-planning-and-control/product-designs/winning-product/` | `winning-product` | entry |
| `skills/system-engineering/hardware/CAD-to-CODE/` | `CAD-to-CODE` | entry |
| `skills/system-engineering/software/starting-off/initial/` | `initial` | entry |
| `skills/system-engineering/software/starting-off/existing/` | `existing` | entry |
| `skills/system-engineering/software/starting-off/handover/` | `handover` | entry |
| `skills/system-engineering/software/pr-reviews/pr-review/` | `pr-review` | entry |
| `skills/system-engineering/software/pr-reviews/2d-pr-review/` | `2d-pr-review` | step |
| `skills/system-engineering/software/frontend-review/` | `frontend-review` | entry |

Entry skills load prompts from the repository when `prompts/` is not beside them. A light install (skills only) is valid. Always install by the **Install as** folder name so slash commands stay `initial`, `pr-review`, and so on.

## 4. Terminal commands to run

Set `TARGET_DIR` to the harness directory from section 2:

```bash
# Pick the target harness directory:
TARGET_DIR=~/.grok/skills      # Grok
TARGET_DIR=~/.claude/skills    # Claude Code
TARGET_DIR=~/.cursor/skills    # Cursor
```

If you are already inside a local checkout of this repository, set `S=./skills` and skip the `git clone` and `rm -rf /tmp/shipyard-install` steps below.

### 4.1 Initial installation (all skills)

```bash
git clone --depth 1 https://github.com/Astro-Reza/shipyard.git /tmp/shipyard-install
mkdir -p "$TARGET_DIR"
S=/tmp/shipyard-install/skills
cp -R "$S/help" "$S/install" "$S/onboard" "$TARGET_DIR/"
cp -R "$S/ext/consult/"* "$TARGET_DIR/"
cp -R "$S/project-planning-and-control/ppc-cam" "$S/project-planning-and-control/ppc-techdata" "$TARGET_DIR/"
cp -R "$S/project-planning-and-control/product-designs/"* "$TARGET_DIR/"
cp -R "$S/system-engineering/hardware/CAD-to-CODE" "$TARGET_DIR/"
cp -R "$S/system-engineering/software/starting-off/"* "$S/system-engineering/software/pr-reviews/"* "$TARGET_DIR/"
cp -R "$S/system-engineering/software/frontend-review" "$TARGET_DIR/"
rm -rf /tmp/shipyard-install
```

### 4.2 Initial installation (single skill or subset)

Replace `<Repo path>` and `<Install as>` from section 3. If installing `pr-review`, also copy `2d-pr-review` (including its `templates/` folder).

```bash
git clone --depth 1 https://github.com/Astro-Reza/shipyard.git /tmp/shipyard-install
mkdir -p "$TARGET_DIR"
rm -rf "$TARGET_DIR/<Install as>"
cp -R "/tmp/shipyard-install/<Repo path>" "$TARGET_DIR/<Install as>"
rm -rf /tmp/shipyard-install
```

### 4.3 Update (existing installation)

**Single skill update** (do not scan other skills):

```bash
git clone --depth 1 https://github.com/Astro-Reza/shipyard.git /tmp/shipyard-install
if [ ! -d "$TARGET_DIR/<Install as>" ] || ! diff -rq "$TARGET_DIR/<Install as>" "/tmp/shipyard-install/<Repo path>" >/dev/null 2>&1; then
  rm -rf "$TARGET_DIR/<Install as>"
  cp -R "/tmp/shipyard-install/<Repo path>" "$TARGET_DIR/<Install as>"
  echo "Updated <Install as>"
else
  echo "<Install as> is up to date"
fi
rm -rf /tmp/shipyard-install
```

**Full update** (compare each installed skill folder against the repo and replace only what changed):

```bash
git clone --depth 1 https://github.com/Astro-Reza/shipyard.git /tmp/shipyard-install
mkdir -p "$TARGET_DIR"
S=/tmp/shipyard-install/skills
for src in \
  "$S/help" "$S/install" "$S/onboard" \
  "$S/ext/consult/cons-mckinsey" "$S/ext/consult/cons-sale" \
  "$S/project-planning-and-control/ppc-cam" "$S/project-planning-and-control/ppc-techdata" \
  "$S/project-planning-and-control/product-designs/winning-product" \
  "$S/system-engineering/hardware/CAD-to-CODE" \
  "$S/system-engineering/software/starting-off/initial" \
  "$S/system-engineering/software/starting-off/existing" \
  "$S/system-engineering/software/starting-off/handover" \
  "$S/system-engineering/software/pr-reviews/pr-review" \
  "$S/system-engineering/software/pr-reviews/2d-pr-review" \
  "$S/system-engineering/software/frontend-review"; do
  name=$(basename "$src")
  if [ ! -d "$TARGET_DIR/$name" ] || ! diff -rq "$TARGET_DIR/$name" "$src" >/dev/null 2>&1; then
    rm -rf "$TARGET_DIR/$name"
    cp -R "$src" "$TARGET_DIR/$name"
    echo "Updated $name"
  else
    echo "Unchanged $name"
  fi
done
rm -rf /tmp/shipyard-install
```

### 4.4 Full mode (offline prompts via symlink)

Use when the user wants the full repository locally so skills never fall back to raw GitHub fetches:

```bash
git clone --depth 1 https://github.com/Astro-Reza/shipyard.git ~/.shipyard
mkdir -p "$TARGET_DIR"
S=~/.shipyard/skills
for src in \
  "$S/help" "$S/install" "$S/onboard" \
  "$S/ext/consult/cons-mckinsey" "$S/ext/consult/cons-sale" \
  "$S/project-planning-and-control/ppc-cam" "$S/project-planning-and-control/ppc-techdata" \
  "$S/project-planning-and-control/product-designs/winning-product" \
  "$S/system-engineering/hardware/CAD-to-CODE" \
  "$S/system-engineering/software/starting-off/initial" \
  "$S/system-engineering/software/starting-off/existing" \
  "$S/system-engineering/software/starting-off/handover" \
  "$S/system-engineering/software/pr-reviews/pr-review" \
  "$S/system-engineering/software/pr-reviews/2d-pr-review" \
  "$S/system-engineering/software/frontend-review"; do
  ln -sfn "$src" "$TARGET_DIR/$(basename "$src")"
done
```

### 4.5 Claude Code plugin alternative

If the user prefers the Claude Code plugin marketplace over `~/.claude/skills/`:

```text
/plugin marketplace add Astro-Reza/shipyard
/plugin install shipyard@shipyard
```

Skills appear as `/shipyard:<name>`.

### 4.6 Windows PowerShell commands

If running on Windows PowerShell instead of bash, set `$TargetDir`:

```powershell
$TargetDir = "$HOME\.grok\skills"      # Grok
$TargetDir = "$HOME\.claude\skills"    # Claude Code
$TargetDir = "$HOME\.cursor\skills"    # Cursor
```

**Initial install (all skills):**

```powershell
$Tmp = "$env:TEMP\shipyard-install"
git clone --depth 1 https://github.com/Astro-Reza/shipyard.git $Tmp
New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null
$S = "$Tmp\skills"
$Paths = @(
  "$S\help", "$S\install", "$S\onboard",
  "$S\ext\consult\cons-mckinsey", "$S\ext\consult\cons-sale",
  "$S\project-planning-and-control\ppc-cam", "$S\project-planning-and-control\ppc-techdata",
  "$S\project-planning-and-control\product-designs\winning-product",
  "$S\system-engineering\hardware\CAD-to-CODE",
  "$S\system-engineering\software\starting-off\initial",
  "$S\system-engineering\software\starting-off\existing",
  "$S\system-engineering\software\starting-off\handover",
  "$S\system-engineering\software\pr-reviews\pr-review",
  "$S\system-engineering\software\pr-reviews\2d-pr-review",
  "$S\system-engineering\software\frontend-review"
)
foreach ($src in $Paths) {
  $name = Split-Path $src -Leaf
  Remove-Item -Recurse -Force "$TargetDir\$name" -ErrorAction SilentlyContinue
  Copy-Item -Recurse -Force $src "$TargetDir\$name"
}
Remove-Item -Recurse -Force $Tmp
```

**Single-skill install or update (no full scan):**

```powershell
$Tmp = "$env:TEMP\shipyard-install"
git clone --depth 1 https://github.com/Astro-Reza/shipyard.git $Tmp
New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null
$Src = "$Tmp\<Repo path>"   # e.g. skills\project-planning-and-control\product-designs\winning-product
$Dest = "$TargetDir\<Install as>"
$Changed = -not (Test-Path $Dest)
if (-not $Changed) {
  git diff --no-index --quiet $Dest $Src | Out-Null
  $Changed = ($LASTEXITCODE -ne 0)
}
if ($Changed) {
  Remove-Item -Recurse -Force $Dest -ErrorAction SilentlyContinue
  Copy-Item -Recurse -Force $Src $Dest
  Write-Output "Installed/Updated <Install as>"
} else {
  Write-Output "<Install as> is up to date"
}
Remove-Item -Recurse -Force $Tmp
```

### 4.7 Cursor Cloud Agents note

Tell the user to enable **Sync Skills for Cloud Agents** in Cursor Settings → Agents if they use Cloud Agents with personal skills.

## 5. Verify

Run checks and record pass or fail.

| Check | Pass when |
| --- | --- |
| Folders exist | Every installed `<skills-dir>/<name>/SKILL.md` is present |
| Flat layout | No nested category folders (`ext/`, `starting-off/`, `pr-reviews/`) sit inside `<skills-dir>` |
| Frontmatter | Each `name` field matches the folder name (where frontmatter is present) |
| `help` readable | Open `help/SKILL.md` and list all entry skills for the user |
| `2d-pr-review` | `templates/` exists if `pr-review` was installed |
| Full clone | If `full` mode, `skills/system-engineering/software/prompt-code-initial.md` exists under `~/.shipyard` |

If any check fails, fix before claiming success.

## 6. Onboard the user and the agent

Print this block to the user:

1. **Installed / Updated:** list skill names and target path (`~/.grok/skills/`, `~/.claude/skills/`, or `~/.cursor/skills/`).
2. **First command:**
   - Grok / Cursor / Claude Code (local skills): `/help` then follow its recommendation.
   - Claude Code (plugin): `/shipyard:help`
3. **Typical paths:**
   - New codebase from Figma → `initial`
   - Existing repo → `existing`
   - Contest or R&D decision → `winning-product`
   - UI feels off → `frontend-review`
   - Agent joining a gated repo → `onboard` (in that product repo, not here)
4. **Update:** user can say `update this skill https://github.com/Astro-Reza/shipyard` (or name one skill) to compare against `<skills-dir>` and update only what changed.

Then run the `help` skill logic yourself: recommend exactly one skill for the user's current workspace (product code vs this toolkit repo).

## 7. Stop

Do not edit the user's product application code during install unless the user asked for `project` install inside that repo and approved writing under `.cursor/skills/` or `.claude/skills/`.