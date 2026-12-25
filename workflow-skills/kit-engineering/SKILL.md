---
name: kit-engineering
description: Lightweight engineering entry point for coding, refactoring, and technical reviews. Use to keep changes simple, expose material assumptions, and verify observable success without loading overlapping specialist workflows.
---

# Kit engineering

Use this as the default engineering operating layer. Repository instructions and the user's request take priority.

1. Establish the smallest observable outcome, the relevant files, and a proportionate check before editing.
2. Treat uncertain requirements as assumptions. State or ask about them only when they could change scope, behavior, safety, or the chosen design.
3. For consequential or framework-dependent changes, run the read-only stack/cache probe and follow the existing continuous clean-code skill’s `references/framework-rules.md`. Use nearest versioned project rule evidence; refresh only when missing, stale, or uncovered. Research authoritative version-matched sources and record rule IDs/checks, unknowns and explicit exceptions. In read-only planning return candidate rules without writing. For material boundaries, compare the existing/simple approach and viable alternatives; apply SOLID contextually and record the chosen/rejected patterns, reason, evidence and checks in the scoped design rationale. Do not treat cache matching or rationale presence as proof of correctness.
4. Make the smallest cohesive change that meets the outcome. Reuse local patterns and dependencies; avoid speculative abstractions, broad cleanup, and unrelated formatting.
5. Preserve public behavior and unrelated work. Handle errors at real boundaries; do not add defensive machinery for impossible paths.
6. Before considering the task done, inspect changed functions for concrete maintainability defects: unclear names, mixed responsibilities, deep nesting (including nested loops), repeated policy logic, dense one-line control flow and needless abstractions. Roughly 40 logical lines or three levels of nesting are review triggers, not automatic violations. Do not introduce wrappers merely to meet a number; keep required algorithms, side-effect order and contracts intact.
7. On consequential or multi-module edits require a read-only `codex_kit_clean_code` review of the exact final diff; fix blocking findings and re-review the changed candidate. For trivial edits an explicit inline check is enough. Use `$continuous-clean-code-refactor` for requested broad cleanup; never silently expand a feature into a rewrite.
8. Run the narrowest meaningful validation, inspect the final diff, and report evidence, skipped checks, and remaining risks. Before each requested commit run the repo's pinned staged formatter and relevant verification; never skip a hook or stage unrelated changes. If partially staged changes cannot be safely formatted, stop before commit and explain. Formatter success is not maintainability evidence.

Existing project rules own planning, debugging, implementation delegation, testing, QA, releases, and security. Do not load another workflow merely to repeat this guidance. Keep every `$skill-name` direct call available; consult focused legacy guidance only when needed, and do not start its setup, specification, ticket, review, or publish workflow unless the user requests it.

Always follow mandatory external-platform skills when their platform or tool is in scope.
