---
name: debug-fix-with-subagents
description: "Investigate a reproducible complex failure with independent evidence, then fix it only if requested. Not for trivial fixes or read-only audit reporting."
---

# Debug and fix with subagents

Use this skill when the user asks to debug, diagnose, reproduce, investigate, fix, repair, stabilize, or validate a bug, regression, failing test, crash, exception, flaky behavior, CI failure, incorrect behavior, or production issue.

## Ponytail Integration

Rely on Ponytail for the root-cause-first, smallest-correct-patch decision after evidence establishes the real flow and affected callers. This skill owns reproduction, parallel evidence gathering, risk escalation, regression coverage, and validation. Security, data-loss, compatibility, and project test requirements override Ponytail's minimum-check floor.

## Model orchestration

Keep the session's selected model for coordination. Use lower-cost roles for bounded mapping and factual evidence. When a disputed root cause or consequential risk could change the fix, use `codex_kit_escalation` for one bounded second opinion if available.

## Core rule

Subagents gather evidence and produce structured results. The parent/main thread owns final judgment, code edits, validation decisions, and the final user-facing report.

## Default workflow

### Phase 1 — Intake

Identify:

- The reported symptom.
- Expected behavior.
- Actual behavior.
- Reproduction steps, if supplied.
- Relevant failing tests, stack traces, logs, CI output, or screenshots.
- The suspected area of the codebase, if any.

Do not ask clarifying questions unless the task is impossible to start. Make a best effort using the available repository and evidence.

### Phase 2 — Parallel investigation

Default to the parent. For a tricky bug, a mapper and validator can run in parallel only when the mapper can trace the suspected code and the validator can reproduce the symptom from the information already available. If one needs the other’s result first, sequence the checks or do them directly. Wait for relevant evidence before choosing a fix. Use one delegation level only: subagents must not spawn children, edit files, or create a competing investigation tree.

Choose only the roles that answer distinct questions:

- `codex_kit_mapper` maps symptoms to files, callers, and nearest tests.
- `codex_kit_support` extracts evidence from existing logs or results; it does not execute checks.
- `validation_runner` safely reproduces the failure or checks the patch locally, reporting exact commands and outcomes.
- `codex_kit_escalation` compares remaining hypotheses only if the initial evidence does not resolve a consequential decision.
- `codex_kit_reviewer` reviews the completed patch when an independent review could catch a real regression.

The parent chooses the fix and regression strategy. If a role is unavailable, handle the question directly or use one general subagent with the same bounded scope.

Each subagent must receive a bounded evidence question and return concise structured findings. Do not paste raw full logs into the main thread unless they are short and decisive.

### Phase 3 — Parent synthesis

After subagents return, synthesize:

- Root cause.
- Confidence level.
- Minimal fix strategy.
- Files to edit.
- Regression test strategy.
- Validation commands.
- Risks and rollback notes.

If subagents disagree, compare evidence and explicitly choose the better-supported explanation.

### Phase 4 — Patch

The parent/main thread should make the smallest safe fix.

Rules:

- Fix the cause, not just the symptom.
- Avoid broad rewrites.
- Avoid unrelated formatting or refactors.
- Avoid deleting, weakening, or skipping tests.
- Avoid swallowing exceptions or hiding errors unless that is truly the intended product behavior.
- Avoid changing public behavior without noting compatibility impact.
- Prefer an added or updated regression test when practical.
- Preserve existing style and conventions.

### Phase 5 — Validation

Run validation in this order when available:

1. The narrow failing test or reproduction command.
2. The new or updated regression test.
3. The closest related test file or package.
4. Lint/typecheck if relevant to the changed files.
5. Broader suite only when it is affordable and useful.

If validation cannot run, state exactly why and what command the user should run.

### Phase 6 — Patch review

Review the final diff yourself. Add `codex_kit_reviewer` after validation only when independent review could catch a consequential regression. Ask for concrete findings about correctness, missing tests, or scope.

The parent/main thread decides whether to make follow-up edits based on the review.

## Output format

Use this final structure:

```markdown
## Summary
- Root cause:
- Fix made:
- Confidence: low | medium | high

## Evidence
- Reproduction:
- Key files/symbols:
- Decisive observation:

## Changes
- File:
  - Change:
  - Why:

## Validation
- Command:
  - Result:
- Command not run:
  - Reason:

## Tests
- Added/updated:
- Coverage rationale:

## Risks and follow-up
- Risk:
- Follow-up:
```

## Escalation rules

Escalate to more careful parent reasoning before editing when:

- The bug affects security, auth, billing, permissions, data loss, migrations, concurrency, cryptography, or production incident response.
- The root cause is uncertain after reproduction.
- The patch would change public APIs or persisted data.
- Tests conflict with the apparent intended behavior.
- The fix requires dependency upgrades, lockfile changes, or environment changes.

## Things not to do

Never do these as shortcuts:

- Do not skip, delete, or weaken tests just to make CI pass.
- Do not add arbitrary sleeps for flaky tests unless timing is proven to be the contract.
- Do not catch and ignore broad exceptions.
- Do not replace specific assertions with broad snapshots unless that improves the test meaningfully.
- Do not make large refactors in the same patch unless required for the bug fix.
- Do not change dependencies without explaining why.
- Do not claim the bug is fixed unless validation supports it or you clearly state validation was not possible.
