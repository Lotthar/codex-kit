---
name: implement-plan-with-subagents
description: "Execute an approved plan with a dedicated implementation worker and mandatory plan, clean-code, and independent-model change reviews. Not initial planning, ordinary fixes, commits, or deployment."
---

# Implement an approved plan with subagents

Use this workflow when explicitly invoked or when asked to execute an approved multi-step plan with subagents. Ordinary small fixes outside this skill keep normal routing. Read the approved plan and applicable AGENTS.md, preserve existing work, and use the smallest compliant implementation. If approval or a consequential decision is missing, stop before editing. No automatic dependency additions, permission changes, commits, pushes, or deployments.

## Required roles

1. `codex_kit_worker`: the single implementation owner. Assign bounded slices and an explicit file allowlist. Only this role edits implementation files and relevant tests; do not silently implement in the parent or substitute another role.
2. `codex_kit_plan_guard`: read-only. Map every approved criterion to implemented and verified, implemented but unverified, missing, blocked, or approved out of scope, with evidence. Flag deviations and missing behavior.
3. `codex_kit_clean_code`: read-only. Check the candidate for mixed responsibilities, long or dense functions, unclear names, deep nesting including nested loops, duplicated policy, coupling, and needless complexity. Roughly 40 logical lines and three levels of nesting are review triggers, not mechanical limits. Check the approved scoped design rationale, actual SOLID boundaries and chosen/rejected pattern tradeoffs; block concrete defects or unjustified abstractions, not failure to use a named pattern. Require explicit rationale for necessary complexity. A passing formatter or inventory is not proof. Do not re-review correctness or block on stylistic preference.
4. `codex_kit_reviewer`: read-only. Independently review correctness, regressions, changed contracts, edge cases, and missing behavioral tests. Its effective model must differ from the worker's effective model. Never count different names or reasoning levels on the same model as independent.

## Execution and evidence

- The parent coordinates. Before edits, record plan revision, stable criterion IDs, expected behavior and proof, ownership, baseline commit and pre-existing diff/untracked paths. Preserve the baseline; isolate the implementation or stop if the new changes cannot be distinguished reliably. Use existing project commands and do not alter unrelated work.
- Confirm approved framework-dependent rule IDs and target scope against current stack fingerprint and rule content hash using the shared `continuous-clean-code-refactor/references/framework-rules.md` workflow. If evidence is stale, refresh in scope or return to the parent for any material design change. Worker, clean-code reviewer, plan guard and correctness reviewer receive identical frozen evidence; clean-code reviewer returns both fingerprints and examined IDs. Never mark a relevant missing/unverified rule check complete.
- Dispatch the worker by exact role and wait. Use `fork_turns="none"` for every dispatch, including optional leaves; pass only the plan, ownership and necessary context explicitly. Capture the writer's actual model from runtime metadata when available; do not trust self-report or infer it from the requested setting.
- Freeze the candidate diff (including new intended files) and its content fingerprint. Start all three required read-only reviewers against that **same** candidate, concurrently when capacity allows, before sharing other reviews. Each returns the fingerprint, criterion or file/line references, evidence and PASS, BLOCK, or UNVERIFIED. Require runtime evidence of a different actual reviewer model; if unavailable or equal, do not mark review complete. An installed TOML is not runtime proof.
- Re-fingerprint the candidate after review and check the file allowlist. Treat any unexpected write or changed fingerprint as an invalid review, not as an automatic fix. Preserve the user's work and stop to reconcile it.
- Send blockers to the worker. On a changed candidate, renew all three verdicts against the new fingerprint, even if only a focused recheck is needed. The parent runs focused behavior checks and relevant broader validation. Preserve failing or skipped checks in the record.
- Report completion only with all named roles, distinct effective writer/reviewer models, three matching passing receipts, and verified in-scope criteria. If a role is unavailable, a receipt is missing or stale, or an acceptance test remains open, report **implementation/review incomplete** and say exactly what is missing. Do not replace an independent receipt with parent self-review. For multi-turn work retain the criterion statuses and evidence in the agreed plan or acceptance record.

## Nested delegation

The optional CLI profile `codex-kit-implementation` enables one additional nesting level with the V1 backend without changing regular sessions. It does not itself select this skill: explicitly invoke `$implement-plan-with-subagents` with the approved plan. Only if the parent explicitly confirms the dedicated profile is active and names a bounded independent question may a required role spawn one approved read-only leaf (prefer `codex_kit_support` or `validation_runner`). No leaf may edit, spawn children, replace a required reviewer, or repeat the parent task. Otherwise all four roles are leaf agents. Read-only is a role instruction in a write-enabled session: children inherit the parent sandbox, and a custom role file does not lower it. For enforced read-only review, use a separate parent turn/session selected as read-only by the user, with the same candidate fingerprint. Never weaken or change the user's permissions automatically. Verify actual sandbox and model metadata during runtime tests.

## Final report

Include plan source and criterion coverage, reviewed candidate and changed files, actual roles and models (or unknown), three review verdicts, commands/tests and results, blockers, and approved deviations. A green test suite is not evidence for a criterion it does not exercise.
