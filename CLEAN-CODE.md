# Codex Kit clean-code rules

Stack fingerprint: 5681e87e0d83594c4a70f5ad992aebc9c24481bbdf54a8b57e07084880647d0a
Reviewed: 2026-12-25

Scope: Node ESM CLI; package engines Node >=20, npm lock, pinned formatter. The current runtime and deployment/CI versions must be checked for a specific change.

## Design rationale

This CLI composes focused functions for planning, filesystem transactions, model routing and skill discovery. Keep pure selection, policy and validation separate from writes and external process adapters. Prefer direct functions and small explicit inputs over a class hierarchy or DI container: the latter would add indirection without multiple genuine providers at these boundaries. For real pluggable tools, keep narrow contracts and test substitutions. Preserve deterministic receipt and rollback semantics. Verify behavior and failure cases through locally isolated fixtures; revisit when a new integration changes the actual boundary. This checkout does not establish live provider dispatch or a runtime guarantee.

### KIT-BOUNDARY — Keep planning and side effects separate

Kind: project convention
Priority: blocking
Applies to: src, bin
Rule: Keep dry-run paths free of external writes; validate inputs and own resources at I/O boundaries. Isolate pure selection logic; apply SOLID contextually.
Evidence: [Node ESM](https://nodejs.org/api/esm.html), [Node test runner](https://nodejs.org/api/test.html), project tests and source contracts.
Verification: isolated project/transaction and model-routing tests.

### KIT-QUALITY — Preserve behavior and reviewed formatting

Kind: project convention
Priority: blocking
Applies to: changed source, scripts and tests
Rule: Keep changes cohesive, avoid speculative abstractions and preserve errors and rollback. Use the pinned staged formatter; review actual boundaries and exact test evidence.
Evidence: scripts/format-staged.mjs, test/format-staged.test.mjs, policies/global.md.
Verification: npm run check, npm test, staged formatter and diff inspection.
