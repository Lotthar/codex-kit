---
name: higgsfield-creative-director
description: |
  Turn a content brief into a staged, reviewable Higgsfield production:
  creative treatment, timed shot plan, prompts, live model/cost discovery, and
  exact-batch approval. Use for a creator brief that needs visual direction,
  coordinated image-to-video work, a presenter concept, or a recoverable media
  session. NOT for an ordinary one-off image, a named Higgsfield slash command,
  publishing, or provider account setup.
argument-hint: "[brief, platform, references, and desired deliverable]"
---

# Higgsfield Creative Director

Create a useful production plan before any provider write. This skill directs
creative work; the connected Higgsfield tools and focused `$higgsfield-*` skills
own their current provider procedures.

## Route the request

- This explicit skill keeps an explicitly requested Higgsfield production in
  Higgsfield. For an ordinary image request without that intent, use the
  available native image tool. For a named Higgsfield slash command, resolve
  that exact command before choosing another workflow.
- `$higgsfield-generate`, `$higgsfield-product-photoshoot`,
  `$higgsfield-soul-id`, and `$higgsfield-faceless-video` remain the specialists
  for their stated work. `/ugc-video`, `/faceless-video`, and `/ad-multiplier`
  remain explicit-only workflows.
- Prefer the connected Higgsfield tools. Use the installed CLI only when the
  plugin cannot perform a needed action and its current schema supports it. Never
  install a CLI, run a remote bootstrap, automate a browser, or select an asset
  by its position in a history grid.

## Plan before generation

Gather only missing choices that materially change the result: audience,
platform, deliverable, source facts, approved references, brand constraints,
language, duration, aspect ratio, output count, and whether a human presenter
is allowed. Preserve supplied people, products, logos, and locations; do not
invent testimonials, results, reviews, scarcity, or product claims.

Write a compact treatment containing the creative promise, visual grammar,
timed beats, shot intent, audio/caption responsibility, reference roles, and
acceptance checks. Read one style group at a time, plus production when needed:

- [creative styles](references/creative-styles.md) for cinematic, 3D, cartoon, comic, action, or anime work.
- [commercial styles](references/commercial-styles.md) for motion graphics, commerce, product, social-hook, or brand-story work.
- [industry styles](references/industry-styles.md) for music, fashion, food, or property work.
- [production](references/production.md) in addition for presenter, still, image-to-video, generation, QA, recovery, or saved work.

Prompt-only work ends with the treatment and prompts. Do not upload references,
create provider sessions, quote with tools that upload remote references, or
submit jobs unless the user asks to continue into generation. A local saved plan
is allowed when the user requests it.

## Staged production

1. Discover available models, presets, input roles, schema constraints, and
   current cost through live Higgsfield tools. Do not hard-code model IDs, price
   tables, durations, free-use eligibility, or performance claims as enduring
   defaults; retain resolved IDs and settings for the approved allocation.
2. Choose the smallest quality-focused first stage: usually a key still or short
   proof when it reduces identity, product, style, or motion risk. Use the final
   production directly only when that proof would add no useful decision.
3. Quote the exact next allocation. State its output count, model/settings,
   approved references, and total credits. A quote is not authorization to run.
   If no estimate is available or credits are insufficient, return the prepared
   plan and stop before paid submission.
4. Submit only after the user approves that unchanged allocation. Free-use
   entitlements also need explicit user intent. Never buy credits or silently
   switch settings to fit a budget.
5. Keep returned provider job IDs and media IDs. Verify completed results with
   the provider's supported result/status surface, then assess the stated QA
   checks. Use the provider's polling/display rules: for example, do not poll
   Ads Studio automatically.
6. After a successful stage, present the proof and quote the next batch. Do not
   continue to final production without approval of its allocation.

## Recovery and project boundaries

An uncertain submission is not a failed job. Stop, inspect the provider's
supported history/status or idempotency recovery path, and record the outcome
before any retry. Never submit a second paid job solely to obtain a display.

For saved generation work, keep a small session under the user's project at
`higgsfield/sessions/<date>-<slug>-<unique>/session.md`; see
[production](references/production.md) for safe path construction. Do not overwrite an existing session.
Do not store credentials, raw provider dumps, or unapproved/private assets.

Nested project instructions override this skill. In One Square Better, use the
operator's reservation, owner-confirmation, safe-import, review-digest, rights,
disclosure, hard-cap, and publication controls. This skill never replaces its
structured records. Publishing remains a separate request.

Read the [inspiration map](references/upstream-map.md) only when provenance or
capability mapping is needed. It documents inspiration, not reusable source text.
