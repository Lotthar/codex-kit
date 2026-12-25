# Codex agent role contracts and migration

Use one agent per distinct question. The parent owns scope, file assignment, synthesis, and final decisions; ordinary workflows use one delegation level. The dedicated implementation profile permits one explicitly authorized read-only leaf per required role. A read-only instruction is not a sandbox boundary. Use an appropriate parent sandbox and verify write ownership on integration.

The preferred set is **16 roles**, not 16 workers per task. The ten Kit roles and `validation_runner` are managed by the model-routing component. The specialist role names below refer to existing global definitions. Preserve existing model selections during wording-only migrations.

| Canonical role | Output boundary | Existing role names to migrate |
| --- | --- | --- |
| `codex_kit_mapper` | Small map of files, symbols, nearest tests and constraints; no patch. | `code-mapper`, `planner_explorer`, `implement_code_mapper`, `debug_triage`, `qa_stack_mapper` |
| `codex_kit_planning_acceptance` | Observable proof of requirements and failure cases before a design is chosen. | Planning only. |
| `codex_kit_planning_architect` | Compare options and draft ordered implementation slices; no edits. | Planning only. |
| `codex_kit_planning_reviewer` | Challenge a frozen plan revision on a different model from its architect. | Planning only. |
| `codex_kit_support` | Extract a fact from existing evidence; no fresh execution. | `failure_log_analyzer`, `implement_docs_scout` |
| `codex_kit_worker` | One approved code or test slice with explicit file ownership. | `implement_worker`, `implementation-worker`, `implement_test_writer` |
| `codex_kit_reviewer` | Review a named diff or plan; findings with severity, evidence, and verification. | `reviewer`, `patch_reviewer`, `risk_checker` |
| `codex_kit_plan_guard` | Evidence per approved criterion; no patch or general code review. | `implement_plan_guard` |
| `codex_kit_clean_code` | Concrete maintainability findings only; no patch, correctness or plan verdict. | `implement_clean_code_reviewer` |
| `codex_kit_escalation` | Independent second opinion on unresolved consequential hypotheses. | `root_cause_scout` |
| `validation_runner` | Run one existing safe local reproduction or acceptance check; command, status, and evidence. | `repro_runner`, `implement_validation_runner` |
| `qa_ui_e2e` | Functional browser journeys; not contrast, focus, or layout review. | Retain same name. |
| `qa_accessibility_visual` | Keyboard, focus, labeling, contrast, and specified viewport layout; not full journey replay. | Retain same name. |
| `qa_api_backend` | API contract, errors, idempotence; not access-denial or database integrity coverage. | Retain same name. |
| `qa_db_integrity` | Constraints, persistence, and rollback in disposable data fixtures. | Retain same name. |
| `qa_security_negative` | Verify expected access denials with approved local or test accounts. No exploit development or production probes. | Retain same name. |
| Parent or plan workflow | Choose options, slice work, plan verification, deduplicate and report. Can ask a mapped role a bounded question if needed. | `implementation_scout`, `fix_candidate_designer`, `implement_task_slicer`, `test_planner`, `regression_test_designer`, `qa_reporter` |

## Compatibility and removal gate

The four ai-tools source workflows, their four active ai-tools copies, and the four installed shared copies now use the canonical roles. Other project skill copies still directly reference several old roles. Treat old files as temporary compatibility entries, not new dispatch targets. Do not remove them based on the repo alone.

Before retiring an old role, inventory exact ID and filename references in canonical sources, installed skills, generated project copies, project overrides, and active task definitions. Migrate callers with an explicit old-to-new map and preserve their actual outputs. Test both the canonical source and installed copy in a fresh session. Archive a superseded role outside the discovery roots only after no active caller depends on it. Keep a recovery copy and record the exact restore path.

## Applying the managed role wording

`node scripts/apply-agent-role-contracts.mjs` previews the narrow changes against `CODEX_HOME`. `--yes` applies them using a tracked transaction. The installer rejects missing or changed owned files, preserves installed parent profile bytes, preserves existing role model and effort, and uses the existing support model selection for the new validator. No broad model catalog refresh is required. Run a second preview for an idempotence check.

## Shared framework rule evidence

Use the existing continuous clean-code workflow's `references/framework-rules.md` for actual version and project-specific rule evidence. Mapper and architect identify compatible rules and evidence-based design alternatives in trusted planning; use SOLID contextually, retain simpler existing patterns when appropriate, and record the selected/rejected approach with verification. acceptance, plan guard and QA verify applicable rule checks. Worker receives the approved rule IDs and stack/document fingerprints; the clean-code reviewer checks the exact same evidence against the candidate. The independent correctness review remains distinct. The AI Software Factory's corresponding roles consume this same target-project contract under the existing approval and isolation boundaries, not a separate policy. Missing evidence and runtime support remain explicit blockers or unverified, not permission to execute a provider.
