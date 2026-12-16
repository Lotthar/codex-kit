---
name: plan-with-subagents
description: "Produce a read-only implementation plan with four permanent planning roles and a cross-model review before approval. Use for non-trivial design, migration, refactor, or multi-file work; never use to implement."
---

# Plan with subagents

Use this workflow for non-trivial plans. Small, clear tasks can stay in normal chat; do not silently downgrade an explicit request for this workflow. The parent owns user decisions and the final handoff. No source or external-state edits, migrations, installs, commits, or deployments. Use a read-only parent session for enforced filesystem isolation; a role instruction does not lower inherited permissions.

## Four required roles

| Exact role | Question and receipt |
| --- | --- |
| `codex_kit_mapper` | What exists? Map relevant files/symbols, contracts, conventions, reusable code, and nearby tests with source pointers. Mark gaps; do not design the solution. |
| `codex_kit_planning_acceptance` | What evidence would prove the request? Map every requirement to observable success, negative cases and validation; identify risky data, dependencies, rollout/rollback checks or unavailable environments where relevant. Do not choose the architecture. |
| `codex_kit_planning_architect` | What is the smallest sound design? Given the first two receipts and user decisions, compare viable options, explain tradeoffs, and draft the ordered plan with testable slices. Do not edit or decide unresolved product choices. |
| `codex_kit_planning_reviewer` | What would make the exact draft fail? Independently check intent coverage, weak assumptions, sequencing, changed boundaries, simplicity, and what tests actually prove. Return revision and PASS, BLOCK, or UNVERIFIED with actionable evidence. Do not redraft the plan. |

## Execution order

1. Capture the goal, non-goals, confirmed constraints, stable requirement IDs (R1, R2, …), and only relevant repository guidance. Dispatch the mapper and acceptance specialist on non-overlapping questions in parallel when capacity permits. Use fresh, narrow context (`fork_turns="none"` when supported); pass the scope explicitly. Wait for both receipts. Ask the user only about decisions that materially change the design; do not guess those decisions or declare a dependent plan ready.
2. Give both receipts to the architect; request a draft with requirement → ordered step → observable proof, dependencies, and sized ownership slices. Prefer existing code and native facilities. Offer a simpler alternative rather than silently dropping scope. Incorporate the parent's decisions and freeze the exact consolidated plan under a revision ID before review.
3. Give the reviewer that exact revision and the original brief/criteria; do not pre-seed the verdict. The reviewer's effective model must differ from the architect's. Verify effective models from runtime metadata when available, not names or self-reported labels. If runtime metadata is inaccessible, check the exact two role configurations and native dispatch receipts. With distinct configured models, say “configured distinct; runtime not verified”; this is not runtime proof. A role mismatch, same effective model, no evidence of distinct models, missing receipt, stale review, or unresolved blocker cannot count as a passing gate.
4. Return blockers to the architect or ask the user about a material choice. Re-review the changed revision; do not reuse a verdict for different scope, ordering, risks, or tests. Refresh earlier evidence only if the revision invalidates it. Use one level of delegation; no planning child spawns another. No generic substitutes for required roles.
5. Report **ready for approval** only with all four receipts, a passing review of the current revision, model separation evidenced as above, and no unresolved decision that changes implementation. Otherwise label the result **draft / review incomplete**, explain what remains, and give the useful partial plan. Do not implement in this workflow. After user approval, hand off the reviewed revision and criterion IDs to `$implement-plan-with-subagents` when appropriate.

## Plan output

Lead with recommendation and tradeoff, then the ordered slices and affected paths. Map each criterion to a step and a check. Include risks, safeguards, rollout/rollback when relevant, and only material unanswered questions. Close with role receipts, reviewed revision, verdict, and model verification status; keep the plan readable and avoid duplicating evidence.
