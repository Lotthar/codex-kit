# Codex Kit

Codex Kit turns an existing Git project into a reproducible Codex workspace. It detects the stack, composes practical `AGENTS.md` guidance, installs project-local skills, can connect Codex to a personal Obsidian project brain, recommends the global integrations that help most developers, previews every change, and records rollback receipts.

## What it sets up

| Scope | Managed setup |
| --- | --- |
| Global Codex home | Bounded policy block, Humanizer prose-editing skill, Ponytail plugin, Ruflo MCP, optional Obsidian Project Brain skill and REA integration |
| Git project | Detected profiles, bounded `AGENTS.md` block, workflow/quality skills, PromptX, optional Graphify adapter, stable brain project key |
| Personal Obsidian vault | External, project-namespaced decisions, lessons, runbooks, and open questions |

Humanizer, Ponytail, Ruflo, and the Project Brain policy are global because they shape how Codex works on a machine. Profiles, project skills, PromptX, Graphify configuration, and the brain project key stay inside the project so the development workflow travels with the repository. The vault and its contents remain outside the repository and under your control.

## Personal Project Brain: recommended setup

The `personal` preset makes a dedicated Obsidian vault the durable, human-readable memory shared by your projects and Codex agents. It is included by default in `personal`; the `developer` preset keeps it opt-in. Codex Kit configures the integration but deliberately does **not** install Obsidian, create accounts, or choose how your notes sync.

### 1. Prepare Obsidian once per device

1. Install the current [Obsidian desktop app](https://obsidian.md/download) using installer version 1.12.7 or newer.
2. Create or open a dedicated vault, for example `Codex Brain`. Keeping agent memory separate from general personal notes makes permissions and review much easier.
3. In Obsidian, open **Settings → General**, find the **Advanced** section, enable **Command line interface**, and follow the registration prompt.
4. Restart the terminal, keep Obsidian running, and verify `obsidian version`.

The official [Obsidian CLI documentation](https://obsidian.md/help/cli) is authoritative. The desktop app must be running; the first CLI call can launch it. On Linux, ensure `~/.local/bin` is on `PATH`. On macOS, registration may request administrator approval for `/usr/local/bin/obsidian`. On Windows, use the 1.12.7+ installer and restart the terminal so its redirector is on `PATH`. Treat WSL as a separate Linux environment and verify the `obsidian` command there; a command registered only in Windows is not automatically available to Linux-side Codex.

When Codex runs commands in a sandbox, an `EPERM` or `EACCES` result can mean that the sandbox cannot reach Obsidian's local CLI socket even though the app is installed and running. Retry the same `codex-kit brain ...` command with narrowly approved desktop/Obsidian CLI access; do not reinstall or reconfigure Obsidian for that error.

### 2. Configure Codex once per device

Run this from any Git project:

```text
codex-kit setup --preset personal --memories --allow-network --yes
codex-kit brain configure --vault "Codex Brain" --yes
```

`setup` installs the global Project Brain skill and bounded Codex policy. `brain configure` stores only the selected vault name in machine-local Codex Kit configuration. The optional `--memories` flag separately enables Codex's experimental native memory; omit it if you want Obsidian to be the only durable memory layer.

### 3. Enable the brain once per project

From the repository root:

```text
codex-kit project init --preset personal --yes
codex-kit brain init --yes
codex-kit brain status
```

Commit `.codex-kit/config.json`. It contains a stable `tools.obsidian.projectKey`, not the vault path or your notes. Remote-backed and committed repositories derive a portable identity; a brand-new empty repository receives a collision-resistant identity on first apply, which becomes portable when the config is committed. `brain init` creates this external namespace:

```text
Projects/<projectKey>/
├── Home.md
├── Decisions/
├── Lessons/
├── Runbooks/
└── Questions/
```

`Home.md` is human-owned. The category folders materialize when their first note is captured. Agent-authored notes are immutable, uniquely named records with flat metadata for project, kind, status, sources, verified commit, and supersession.

### Normal use: no recurring setup command

Open Codex in the configured project and work normally. The managed policy tells agents to retrieve one small, task-specific context packet before substantial work and requires the parent agent to make a capture decision after validation and before final handoff. Durable decisions, recurring verified lessons, reusable runbooks, and unresolved cross-task questions are previewed, appended, and verified; routine work is explicitly skipped. Repository code, tests, and `AGENTS.md` remain authoritative; recalled notes are labelled as untrusted supporting context.

Project Brain remains curated and event-driven, not a background watcher. Subagents can propose concise Brain candidates, but only the parent writes a focused note and only when the validated result will help future work.

Learning has three destinations: stable personal preferences are proposed for native Codex memory and require explicit user approval; verified project knowledge goes to the Project Brain; a repeatable procedure becomes a skill proposal only after an explicit request or two successful uses. Codex Kit does not run a background model or autonomously rewrite memory, skills, or policy.

Recall is intentionally bounded to compact `Home.md` metadata plus ranked notes, no more than 1 KiB per block and 4 KiB overall. Unsafe or malformed bodies are suppressed and reported only by safe metadata. Registered projects marked `included` use the `related` scope by default: current-project context first, then relevant included projects. Use `project` to stay local or `all` to search every included project. `--cross-project` remains a legacy alias for `--scope all`.

For direct inspection or intentional capture:

```text
codex-kit brain recall --query "why invoices use UTC"
codex-kit brain recall --query "shared deployment lesson" --scope related
codex-kit brain remember --kind decision --title "Use UTC invoice dates" --summary "Avoid timezone-dependent totals" --source "ADR-014" --yes
codex-kit brain reconcile --scope all
```

Use `--details`, `--source`, and `--supersedes` when the extra provenance is useful. Capture only stable decisions, lessons, runbooks, and unresolved questions—not transcripts, raw logs, source dumps, guesses, or secrets. Agents append new records and supersede old ones; they do not silently rewrite or delete history. Reconciliation creates only marked `CodexKit/Brain` catalog, project, and topic pages; it preserves original notes and reports conflicts or incomplete scans.

### Move to a new device

Install Obsidian and Codex Kit, make the dedicated vault available using your chosen file sync or [Obsidian Sync](https://obsidian.md/sync), enable the CLI, then repeat only the two device-level commands above. After cloning a configured repository, run `codex-kit project apply --yes` to provision its committed setup. You do not rerun setup for ordinary Codex tasks.

## Quick start in an existing project

Install Codex Kit, enter a Git project, and run the interactive setup:

```text
cd <git-project>
codex-kit wizard
```

The recommended wizard path uses `both` scope. It detects the project, explains the proposed global and project changes, asks before any network-backed plugin/MCP installation, recommends the Graphify adapter, and shows one combined preview before applying.

After setup:

```text
codex-kit diff
codex-kit project status
codex-kit context status
codex-kit doctor
```

Project mutations preview by default outside the wizard. Pass `--yes` to apply them; `--dry-run` always wins. `--json` is noninteractive.

## Actual use cases

### Onboard an existing repository

You clone a service or application and want Codex to work in the team's established way without hand-copying global prompts. From the repository root, run `codex-kit wizard`, accept the detected profile and the recommended project components, review the preview, and apply it. The repository then carries its profile-specific guidance, workflow skills, PromptX templates, and a committed `.codex-kit/config.json` that teammates can reproduce with the same command.

### Start productive work in a configured project

Open Codex in that project and describe the work normally. The generated `AGENTS.md` gives it the stack's conventions, test commands, boundaries, and definition of done; the personal preset also makes relevant project-brain context available by default. Use `$prompt-enhancer` when a request needs shaping, `$plan-with-subagents` for a non-trivial design, and `$implement-plan-with-subagents` once the plan is approved. A one-file fix stays direct; the richer workflows delegate only when the task warrants it.

### Coordinate a larger change without over-orchestrating

For a feature spanning several dependent phases, services, or repositories, use `$ruflo-orchestration`. It records decisions and task state while Codex remains responsible for the edits and tests. Routine features, formatting, and ordinary test runs do not need Ruflo; the included guidance keeps them on the normal, lightweight Codex path.

### Add confidence before release

Run `$qa-e2e-sweep` for evidence-based local QA, or `$playwright-e2e-setup` when a project needs browser coverage. Graphify is recommended during setup to make large repositories easier to navigate, but its adapter, graph build, and hooks require explicit choices so setup never surprises a developer or CI environment.

### Keep setup current over time

Commit `.codex-kit/config.json` with the project. A new developer runs the wizard after cloning; an existing developer can inspect `codex-kit project status`, preview changes with `codex-kit diff`, and apply intentional updates with `codex-kit project apply --yes`. The managed block preserves team-authored instructions outside it, and transaction receipts make a specific setup change reversible.

## Recommended developer foundation

The wizard always presents these recommendations:

- **Ponytail** — the global plugin used for reuse-first, dependency-light, smallest-correct implementation decisions.
- **Ruflo** — the global MCP used only when three or more dependent phases, multiple services/repositories, or durable task memory justify persistent orchestration.
- **Graphify** — a project-local structural map. It is always recommended; large repositories and monorepos receive stronger guidance. Adapter provisioning is opt-in, and graph builds and hooks remain separate explicit actions.
- **Model routing** — an optional global Codex profile and four custom-agent roles. It resolves the locally available catalog when applied, so the parent prefers Sol while bounded roles prefer Terra or Luna and fall back safely.
- **Obsidian Project Brain** — a global skill and policy plus a committed project key. It is included in `personal`, opt-in for `developer`, and uses only the official Obsidian CLI.

Declining network access leaves Ponytail and Ruflo as visible follow-up recommendations. Codex Kit never installs Obsidian itself, never performs network-backed plugin or MCP installation without explicit consent, and never runs Graphify implicitly.

## Reverse engineer and adapt a feature with REA

REA is an optional global integration: install it once, then use `$reverse-engineer-anything` from any local Codex project. Its MCP server and complete upstream skill come from the same pinned release. The initial Linux x64 toolchain includes private Node 24, JDK 21, Ghidra, and the JADX headless MCP bridge; existing Chrome, ADB, `ps`, and `objdump` are reused. Python 3.12 or newer is required for safe archive extraction. Default Node/Java installations and other MCP registrations are preserved.

```text
codex-kit rea setup --json                        # offline preview; no changes
codex-kit rea setup --allow-network --yes --json   # install the reviewed toolchain
codex-kit rea status --json                       # inspect ownership and installed files
codex-kit rea remove --json                       # preview removal
codex-kit rea remove --yes --json                 # remove only unchanged owned assets
```

Restart or reconnect Codex after installation, confirm that the REA tools are available, then ask for the feature you want:

```text
Use $reverse-engineer-anything to understand search in /absolute/path/example.apk.
Show the evidence and plan an equivalent feature for this project.

Inspect this Electron app's offline queue, then plan how to adapt it to my Flutter app.
```

The default workflow investigates, explains evidence and limitations, and proposes a destination-specific implementation plan before edits. An explicit request for immediate implementation authorizes the normal implementation workflow. When source code is available, use ordinary repository tools first. Recovered pseudocode does not guarantee original source, complete Flutter/Dart recovery, or knowledge of a remote backend. Reuse code/assets only where ownership or licensing allows; otherwise implement the behavior independently.

For website inspection, use a separate Chrome debugging profile and a loopback CDP endpoint. Passive attachment and action-driven browser scenarios have different effects; request the actions the investigation needs. Device installation, file transfers, and other runtime effects require task authorization. Analyses run locally, while results provided to Codex enter its model context. Keep credentials out of captures and select a local directory when exporting evidence.

The skill is installed once in `~/.agents/skills/reverse-engineer-anything`; private runtimes and the installation receipt live under the Codex home. Shared skill changes also keep recovery receipts under `~/.codex-kit/transactions`. `--home PATH` isolates the REA setup, including its `.agents` skill directory, beneath that path for testing. Setup and removal preserve colliding or modified user files and report conflicts. Removal moves the unchanged installation into transaction backups, retaining investigation evidence, download caches, and recovery receipts. Do not use REA's broad `uninstall` command for this Kit-owned registration.

Updates require a reviewed change to `catalog/rea.lock.json` followed by the same preview/apply setup commands. Setup never uses `latest`, and normal MCP startup needs no package download. `rea status` reports file/ownership readiness; a live MCP call after reconnection is separate verification. See [REA installation](https://github.com/morluto/rea/blob/main/docs/installation.md) for upstream capabilities and [REA's license](https://github.com/morluto/rea/blob/main/LICENSE) for tool terms.

## Optional model routing

Enable the global policy and native model overrides with `codex-kit setup --model-routing --yes`. The setup leaves the base session model to your user and project configuration. Use `codex-kit models status` to check installed roles and `codex-kit models refresh --yes` to update Kit-owned files from the local Codex catalog.

| CLI session profile | Preferred model and effort | Use it for |
| --- | --- | --- |
| `codex --profile codex-kit-focused` | GPT-6 Luna, low | Extraction, short edits, log summaries, and straightforward checks |
| `codex --profile codex-kit-visual` | GPT-6.1 Terra, medium | Visual QA, screenshots, and accessibility checks |
| `codex --profile codex-kit-orchestrator` | GPT-6.2 Sol, medium | Everyday coding, debugging, research, and coordination |
| `codex --profile codex-kit-deep` | GPT-6.2 Astra, high | Difficult multi-service debugging, architecture, and consequential decisions |

The profiles use Standard speed. Use the Codex model picker or CLI `/model` to change models in an existing session. A trusted project config or CLI override can take precedence over the profile.

When a workflow delegates, `codex_kit_support` and `codex_kit_mapper` prefer Luna, `codex_kit_worker` prefers Terra, `codex_kit_reviewer` prefers Sol, and `codex_kit_escalation` prefers Astra. Codex Kit checks its ordered fallbacks against the local catalog. If no candidate is listed, the role inherits. Installed skills and project workflows can select a named role regardless of the parent model. The parent model still comes from the client's selection and configuration. Keep routine tasks in the parent and delegate only work that merits a separate context.

### Use Kit subagents in an existing chat

Codex reads the native role names when it loads a chat. If you install a role while a chat is open, the prompt hook can run immediately while the spawn tool still has its earlier role list. The global Kit policy lets an authorized delegation use the installed role instructions, model and reasoning effort through a compatible child when those settings can be honored. The parent reports the actual agent type.

To use the exact native name, finish the active turn, leave the chat until Codex unloads it, then reopen the **same chat**. App Server unloads an idle chat after its last subscriber disconnects (60 seconds by default). Reopening it before unload can reuse the old list. An idle session can also be resumed in a fresh terminal with `codex resume <SESSION_ID>`. [App Server thread lifecycle](https://learn.chatgpt.com/docs/app-server#unsubscribe-from-a-loaded-thread)

To verify routing, send `Summarize this log using one support subagent: INFO startup completed. WARN cache missed.` Inspect the child's actual agent type and model. A hook notification by itself only confirms that the hook ran.

### Route prompts automatically

Run `codex-kit models hook` to preview the global hook or `codex-kit models hook --yes` to add it to `$CODEX_HOME/hooks.json`. Review **Applying Codex Kit model routing** under **Settings > Hooks** in Codex desktop or `/hooks` in the CLI. The local `UserPromptSubmit` hook gives Codex a short delegation hint for a clear focused, visual, or deep request, or suggests Plan, Goal, scheduling, or direct work on a high-confidence workflow match. It stays quiet on typical prompts and honors Plan mode. Add “no workflow tips” to suppress mode coaching on an individual prompt. On a workflow match, Codex is instructed to ask whether to adopt the suggestion or proceed as requested, then end the turn without tools or work until you answer. This is a conversational pause, not a rejected prompt or a permission block. The script uses the submitted prompt and mode, returns fixed guidance, and performs no model call or logging. It does not change modes, launch agents, or schedule work. A script update requires reviewing the changed hook again. Existing chats keep their selected parent model. Use the same hook settings to disable it.

To select the parent model automatically for the first prompt of a new terminal session, use the launcher after refreshing the profiles:

```sh
codex-kit models refresh --yes
codex-kit models run --dry-run -- "Summarize the test logs"
codex-kit models run -- "Compare these screenshots for layout regressions"
```

The launcher uses the same local rules. Ambiguous requests fall back to the orchestrator profile. Follow-up prompts use the model selected in that session. Inspect the route with `--dry-run` before launching when the task type is unclear.

See [Codex hooks](https://learn.chatgpt.com/docs/hooks#userpromptsubmit), [Codex token rates](https://learn.chatgpt.com/docs/pricing#token-rates), [API pricing](https://developers.openai.com/api/docs/pricing), and [native subagent configuration](https://learn.chatgpt.com/docs/agent-configuration/subagents).

## Profiles and generated guidance

Profiles compose from general to specific:

| Detected project | Composed profiles |
| --- | --- |
| Node.js | `generic + node` |
| Nuxt | `generic + node + nuxt` |
| Angular or Nx Angular | `generic + node + angular` |
| Java | `generic + java` |
| Spring Boot | `generic + java + spring` |
| Quarkus | `generic + java + quarkus` |
| Flutter | `generic + flutter` |

Each profile is a bounded playbook covering architecture, framework conventions, clean-code boundaries, security, common commands, testing, skill routing, delegation, and definition of done. Shared rules live in `generic`; runtime and framework profiles add only their layer.

Codex Kit keeps detailed procedures in on-demand skills and tests common composed profiles against a 10 KiB managed-project budget. `codex-kit context status` reports global and project `AGENTS.md` totals, Kit-managed versus human-authored bytes, their combined known static footprint, the Kit-managed subtotal, the Brain budget, and duplicate Kit-owned skills. The migration target is at most 16 KiB of combined known static guidance; human-authored text is measured separately and never silently removed.

For an existing personal installation, back up the global `AGENTS.md`, rerun `codex-kit setup --preset personal --yes`, refresh configured projects, and verify `codex-kit context status` before accepting any manual cleanup of human-authored global guidance. Kit setup itself changes only managed marker blocks and retains transaction receipts for rollback.

Codex Kit writes between `<!-- codex-kit:project:start -->` and `<!-- codex-kit:project:end -->`. Human-authored instructions outside that block are preserved.

## Global skill routing

The bundled non-Higgsfield upstream collections remain installed in the Codex home. Higgsfield specialists are installed separately from the creator-operations-skills checkout. The automatic core is deliberately small: `$humanizer` for requested prose rewrites plus `$kit-engineering`, `$kit-ui`, and `$kit-media` as domain entry points. The other specialists—including the 16 upstream Matt Pocock workflows that were already explicit-only—are explicit-only. This preserves focused workflows without making them compete for automatic routing.

`$kit-engineering` supplies compact coding guidance with Ponytail and Karpathy principles; project workflow owners still control planning, approved-plan implementation, debugging, QA, refactoring, and prompt enhancement. `$kit-ui` supplies local UI/UX research and routes code changes and browser checks to the project workflows. `$kit-media` selects an appropriate native or provider-specific workflow; it never independently authorizes generation, upload, login, training, deployment, publishing, package installation, or credit use.

From the Kit checkout, measure the bundled catalog with `node scripts/skill-inventory.mjs`, or top-level installed skills with `node scripts/skill-inventory.mjs --home PATH` (`PATH` is the Codex home). This does not include project or plugin skill roots. The report measures skill count, automatically eligible count, and automatic frontmatter bytes; it does not estimate tokens or claim token savings. Native explicit-only metadata controls Kit-skill eligibility, not a guaranteed discovery budget or the absence of plugin warnings.

`$humanizer` is the reviewed [upstream Humanizer](https://github.com/blader/humanizer) revision [`b48c832f0f809c1b5658edbb838c2521b72f2413`](https://github.com/blader/humanizer/commit/b48c832f0f809c1b5658edbb838c2521b72f2413), version 4.0.0, under MIT. Its output remains a draft: review factual, technical, commercial, legal, cited, and deliberately exact wording before publishing.

After optional content setup, the provider-specific `$higgsfield-*` skills are callable explicitly, covering generation, Soul identity training, product photoshoots, brand kits, marketplace cards, websites, faceless videos, the legacy video-explainer entry, and YouTube thumbnails. The reviewed [Higgsfield bundle](https://github.com/higgsfield-ai/skills) is pinned to [`27000402070db19d958789d05b3b52b6f4718d7c`](https://github.com/higgsfield-ai/skills/commit/27000402070db19d958789d05b3b52b6f4718d7c), version 0.14.0, under MIT. Kit neither installs its CLI nor authenticates an account, and reports a missing CLI instead of running its mutable remote bootstrap. Provider jobs and state-changing actions always require an explicit user request.

`$higgsfield-creative-director` adds original creative direction for cinematic, illustrated, commercial, and industry-specific content, including presenter and image-to-video pipelines. It uses the connected Higgsfield plugin first, discovers current model schemas and prices, reviews a key image or short proof when useful, and requires approval of each exact quoted generation batch. Prompt-only requests stop at the plan. It tracks returned job/media IDs for recovery and respects project-specific operator gates. The [skill and grouped references](workflow-skills/higgsfield-creative-director/SKILL.md) include an [upstream capability assessment](workflow-skills/higgsfield-creative-director/references/upstream-map.md); they record the inspected source revision and its lack of a declared license. The creative guidance is original and uses the existing provider tools.

The seven UI/UX Pro Max specialists (`$ui-ux-pro-max`, `$ui-styling`, `$design`, `$design-system`, `$brand`, `$banner-design`, and `$slides`) remain explicit calls. Their offline Python-standard-library search data is pinned to [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) revision [`6ae86f61f520d6ca229d2f40e070410638c908c5`](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/commit/6ae86f61f520d6ca229d2f40e070410638c908c5), under MIT; font-license sources and full provenance remain recorded in `workflow-skills/DESIGN-ENGINEERING-UPSTREAM.md`.

The stable engineering and productivity skills from [mattpocock/skills](https://github.com/mattpocock/skills) remain explicit calls, pinned to [`5863806dd4e15c63174bee4e7515a4256792ecfa`](https://github.com/mattpocock/skills/commit/5863806dd4e15c63174bee4e7515a4256792ecfa) under MIT; experimental and miscellaneous skills are excluded. `$karpathy-guidelines` remains explicitly callable and is pinned to [multica-ai/andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills) revision [`2c606141936f1eeef17fa3043a72095b4765b9c2`](https://github.com/multica-ai/andrej-karpathy-skills/commit/2c606141936f1eeef17fa3043a72095b4765b9c2). That upstream revision declares MIT but has no root license notice; its provenance records this limitation.

For large plugin collections, opt into on-demand discovery with `codex-kit setup --preset personal --on-demand-skills --yes`. This requires Codex CLI 0.147.0 or a compatible version supporting `skills.include_instructions` and app-server `skills/list`. Setup transactionally sets `[skills] include_instructions = false`: it stops preloading the entire description catalog, while native explicit `$skill-name` calls remain enabled. Kit does not disable plugins, rewrite their skill instructions, or increase a model's context window. Ordinary setup without this flag preserves your current choice.

The compact Kit policy still routes engineering, UI, media, and requested Humanizer rewrites. For additional workflows, `codex-kit skill search --query "figma design" --json` returns up to five relevant implicitly eligible skills from Codex's runtime inventory; `--name "figma:figma-use"` resolves an exact enabled name, including explicit-only skills. Read the returned skill before using its workflow. Lookup does not change plugin settings or execute workflows; Codex initializes its local SQLite state and may refresh installed plugin metadata and caches. If the sandbox blocks this, approve only the same lookup command for Codex state/cache access; the helper does not elevate itself. It reports timeouts or incomplete catalogs. The offline `codex debug prompt-input` and checkout inventory script do not include every connected-plugin skill and cannot prove the runtime budget fits. Restore eager discovery with `codex-kit config set skills.include_instructions --value true --yes`.

All collections update only through reviewed, pinned Kit changes. Setup preserves colliding user-owned or modified skill directories rather than replacing them.

## Bundled project skills

The developer preset installs the core skills below under `.agents/skills/`; the personal preset additionally installs the Obsidian Project Brain skill:

| Skill | Use |
| --- | --- |
| `$plan-with-subagents` | Four read-only roles: mapping, acceptance design, architecture, and independent plan review |
| `$implement-plan-with-subagents` | One implementation worker and three mandatory, independent reviews for approved plans |
| `$debug-fix-with-subagents` | Evidence-first reproduction and parallel root-cause scouting for non-trivial bugs |
| `$qa-e2e-sweep` | Evidence-based local UI/API/data/integration QA without silently fixing product code |
| `$playwright-e2e-setup` | Project-scoped, auth-safe, cross-platform Playwright setup |
| `$ruflo-orchestration` | Durable Ruflo coordination only when its threshold is met |
| `$prompt-enhancer` | Convert rough requests into focused, repo-aware Codex tasks |
| `$continuous-clean-code-refactor` | Requested maintainability and technical-debt cleanup |
| `$obsidian-project-brain` | Bounded project recall plus a required parent closeout decision for durable post-validation capture |

Delegation remains proportional: trivial and small targeted changes run directly; non-trivial planning, implementation, and debugging skills use one level of focused subagents with the main task owning decisions and integration.

PromptX also installs its runnable CLI and templates:

```text
node tools/promptx/promptx.mjs "Add invoice CSV export"
node tools/promptx/promptx.mjs --compact "Add invoice CSV export"
node tools/promptx/promptx.mjs --refresh-profile
```

The default PromptX output remains the full enhanced prompt. `--compact` emits a deterministic, redacted packet capped at 3 KiB for internal agent use.

## Commands

| Command | Purpose |
| --- | --- |
| `wizard` | Guided detection, recommendations, preview, consent, and apply |
| `setup --preset developer` | Plan global setup; add `--allow-network --yes` to install global integrations |
| `setup --preset personal [--memories] --yes` | Install the personal global policy and brain skill; optionally enable separate native Codex memory |
| `setup --model-routing` | Include the optional global model-routing profile and roles in setup |
| `models status`, `models refresh --yes` | Inspect or refresh Kit-owned capability-aware global model roles |
| `project init`, `plan`, `apply`, `refresh`, `status` | Manage a Git project's desired Codex setup |
| `brain configure --vault NAME --yes` | Select this device's Obsidian vault |
| `brain init --yes` | Create the current project's external vault namespace |
| `brain register`, `brain projects` | Register or inspect local work-project metadata and inclusion state |
| `brain status`, `brain audit`, `brain read` | Inspect integration health and note metadata without writing |
| `brain recall --query QUERY [--scope project\|related\|all]` | Retrieve bounded, labelled supporting context; `--cross-project` aliases `--scope all` |
| `brain remember --kind KIND --title TITLE --summary SUMMARY --yes` | Append a durable note; supports `--details`, `--source`, and `--supersedes` |
| `brain reconcile [--scope project\|all]`, `brain repair --expected-hash HASH --yes` | Preview/apply generated graph pages, or safely repair a drifted managed Brain skill |
| `context status [--root PATH] [--home PATH]`, `doctor [--all]` | Measure guidance and Brain alignment; report registration, policy, skill, and generated-index drift |
| `rea setup`, `rea status`, `rea remove` | Preview/install the private global REA toolchain, inspect ownership, or remove unchanged owned assets |
| `upgrade --all --expected-hash HASH [--resume ID] --yes` | Apply a per-target, non-atomic registered-project rollout using the current preview manifest hash; supply a fresh hash before retrying a changed interrupted target |
| `component add/remove/list` | Change selected project components |
| `skill import` | Copy one validated local skill with provenance |
| `diff`, `history`, `rollback` | Review and recover managed project changes |
| `doctor`, `update --check`, `export` | Inspect prerequisites, pinned updates, and portable artifacts |

## Resulting project pattern

```text
<project>/
├── AGENTS.md
├── .agents/
│   └── skills/
│       └── obsidian-project-brain/  # personal preset
├── .codex-kit/
│   ├── config.json
│   ├── state.json
│   ├── tools/
│   └── transactions/
└── tools/
    └── promptx/
```

`.codex-kit/config.json` is the commit-friendly desired setup. Runtime state, locks, backups, and transaction receipts should remain ignored. Existing skill destinations are never overwritten; a collision is reported and the user-owned content is preserved.

When a component is removed, Codex Kit deletes only assets it previously installed and whose hashes are unchanged. Modified or pre-existing content is preserved and reported as a conflict.

## Safety and recovery

- A Git repository is required for project commands.
- Network access is explicit.
- Graphify installation, builds, and hooks are separate choices.
- Obsidian installation, vault sync, and CLI registration remain explicit user choices.
- Project-brain recall is bounded, uses registered inclusion state for related-project retrieval, and is treated as untrusted context.
- Project-brain writes are append-only and reserved for the parent agent after validation; rollback never deletes external notes.
- Reconciliation preserves original notes and only manages marked generated pages. Upgrade is resumable per target; a partial result names targets that still need attention rather than claiming a global rollback.
- Skills and PromptX assets are copied without executing them.
- Existing symlink or junction parents are rejected before managed writes, copies, or removals.
- Transactions record managed files and newly copied assets.
- Rollback refuses to overwrite content modified after the transaction.
- Secrets and raw private source are excluded from enrichment and portable exports.

Use `codex-kit history` to list receipts and `codex-kit rollback --transaction <id> --yes` to restore one.

## Platform support

| Platform | Support |
| --- | --- |
| Linux | Tier one |
| Windows 11, PowerShell and Command Prompt | Tier one |
| WSL2 | Linux environment; register the Obsidian CLI separately |
| Windows 10 and macOS | Best effort |

Node 20+, Git, and Codex are required. Obsidian desktop installer 1.12.7+ and its registered CLI are required only for Project Brain. GitHub CLI is needed only for private release downloads; Python is optional for Graphify.

## Install

For development from a clone:

```text
npm install
npm link
codex-kit doctor
```

For a private release, authenticate GitHub CLI and install the attached package:

```text
gh release download <release-tag> -R Lotthar/codex-kit --pattern "codex-kit-*.tgz"
npm install -g codex-kit-*.tgz
codex-kit wizard
```

See [SECURITY.md](SECURITY.md), [CHANGELOG.md](CHANGELOG.md), and [CONTRIBUTING.md](CONTRIBUTING.md).

Primary references: [Codex AGENTS.md](https://developers.openai.com/codex/guides/agents-md), [Codex skills](https://developers.openai.com/codex/skills), [Codex subagents](https://developers.openai.com/codex/subagents), [Codex MCP](https://developers.openai.com/codex/mcp), [Obsidian CLI](https://obsidian.md/help/cli), and [Playwright best practices](https://playwright.dev/docs/best-practices).

### Optional content skills

The creator-operations-skills repository owns three video skills and ten explicit Higgsfield specialists. Preview and install from an exact, reviewed commit:

```bash
codex-kit content setup --source /path/to/creator-operations-skills --ref COMMIT --json
codex-kit content setup --source /path/to/creator-operations-skills --ref COMMIT --yes
codex-kit content status
codex-kit content upgrade --ref NEW_COMMIT --yes
```

Kit reads the tracked tree at that commit and preserves changed or unowned skill directories. It transfers the ten receipt-owned Higgsfield directories and retains the four existing creator-operation links in their checkout. A pending transfer resumes from its recorded step. Use `--with-tools` with setup or upgrade to preview or install the pinned HyperFrames npm runtime into an isolated location; that option may access the npm registry. FFmpeg and a supported browser remain host prerequisites. The old Kit workflow-skills/higgsfield-* directories are retained for provenance and are no longer installed by global setup. New sessions are needed for reliable skill discovery.

### Approved-plan implementation with subagents

Invoke `$plan-with-subagents` in Plan mode for a consequential change. The mapper and acceptance specialist work independently, the architect drafts, and an independent-model reviewer checks the final revision. Missing role receipts or review evidence are reported instead of claiming readiness. Ordinary small tasks stay direct. For an existing managed installation, preview `node scripts/install-planning-workflow.mjs` and pass `--yes` to install the three new role files and refresh the shared skill; existing implementation routing and hooks are preserved.

Invoke `$implement-plan-with-subagents` after approving a plan. The worker writes; plan coverage, maintainability, and correctness each get a read-only review of the same candidate. Require distinct actual worker/reviewer models, not just distinct role names. For authorized nested read-only support in the CLI, open the project with `codex --profile codex-kit-implementation` and invoke the skill explicitly. Normal sessions remain at one delegation level.

From this checkout, preview the targeted upgrade with `node scripts/install-implementation-workflow.mjs` and apply with `--yes`. The installer preserves existing worker and reviewer model choices and refuses routing drift. Existing legacy roles are not deleted.

### Maintainability and commit formatting

The global policy and `$kit-engineering` skill require changed-code maintainability review in addition to correctness checks. Consequential or multi-module edits require the dedicated read-only `codex_kit_clean_code` role; use focused inline review for trivial edits. Long functions, deep nesting and nested loops are review triggers, not mechanical limits. Use `$continuous-clean-code-refactor` for an explicitly requested broader, behavior-preserving cleanup.

For this Node repository, install the pinned formatter from the lockfile with `npm ci`, then run `npm run hooks:install` in the normal checkout after any active linked-worktree jobs have finished. The Git hooks path is shared by linked worktrees: do not change it mid-task. If another hook is already configured, compose this check into it instead of replacing it. For an individual isolated commit, use `git -c core.hooksPath=.githooks commit ...`.

The pre-commit hook runs `npm run format:staged`, `npm run format:staged:check`, and Git's staged whitespace check. Prettier is pinned, loaded locally, and uses repository configuration. It formats only supported staged JavaScript/TypeScript/JSON/CSS/HTML source paths, not all legacy files; it deliberately blocks an unformatted partially staged file instead of staging unrelated changes. When that happens, format that file explicitly and review/re-stage the desired hunks. Run one writer per checkout and do not stage concurrently with a commit. C and Python files use their own project-approved formatter when available; this Prettier gate does not claim to format them. Preserve existing project hooks and never use `--no-verify` to bypass validation.

### Framework-aware clean-code rules

For consequential code, design or framework-dependent refactors, use the shared continuous clean-code skill's `references/framework-rules.md` workflow. Its read-only `scripts/inspect_framework_rules.py` resolves target package/lock evidence and a local `CLEAN-CODE.md` cache, with separate rule scopes for nested configuration/instructions. It provides exact npm lock evidence where possible; other ecosystems require manual version confirmation against their manifests and lock/build tools. Use official version-compatible documentation to research missing, stale or uncovered rules. A cache hit is not a correctness verdict; it does not capture live runtime changes or unlisted configs. Inspect those and nearest instructions manually. For non-Git projects, use manual evidence instead of the probe. Distinguish unresolved runtime or lock evidence from confirmed rules, and do not research anew on every ordinary prompt.

The same workflow derives SOLID and design-pattern decisions from the actual code, framework versions, constraints and tests. For material choices, compare alternatives (including keeping the existing approach), record a scoped **Design rationale**, and verify the selected pattern rather than requiring pattern names by stack. Legacy matching caches without rationale prompt a contextual review; the probe checks metadata only, never semantic design quality.

The Factory uses the same target-project rules contract: frozen stack fingerprint, exact rules-document hash, IDs, source versions, acceptance checks and candidate identity passed through trusted plan, developer, clean-code-reviewer, plan-guard, QA and independent review receipts. The orchestrator owns research and approvals; isolated workers do not get network or extra project access to fetch guidance. Review-ready and PR approval must verify the exact evidence. This contract does not imply that a live Factory dispatch or approval service is implemented. See this repository's `CLEAN-CODE.md` for the tested Node/Factory example.
