# Production and continuity

## Choose the smallest path

- **Presenter:** confirm the person, likeness permission, adult status where relevant,
  disclosure decision, and whether a generated presenter is permitted. Build identity
  consistency from an approved reference, not an assumed resemblance.
- **Still image:** define frame, focal subject, action, reference roles, composition,
  and exclusions. Review a key still when it will drive later shots.
- **Image to video:** first approve the still or exact provider media ID; then define
  motion, camera, duration, and audio roles. Do not substitute the newest gallery item.
- **Full production:** stage proof → review → quoted final batch → verified delivery.
  Keep the staging only when it resolves a real visual or factual risk.

## Session record

Create this only when generation or saved work is requested, at
`higgsfield/sessions/<date>-<slug>-<unique>/session.md` in the user's project.
Build the slug from lowercase ASCII letters, digits, and hyphens only; use
`content` if empty. Choose a new unique suffix. Before creating files, verify
the resolved path stays within the selected project and its session root,
including existing symlinks; reject escapes. Never overwrite an existing session:

```markdown
# <title>

- Brief and source facts:
- Rights/disclosure decision:
- References and their roles:
- Treatment and prompt version:
- Active workspace:
- Stage/approval/status:
- Approved allocation: <resolved model ID/settings/count/credits>
- Canonical provider job/media IDs:
- Result selection and QA (including audio when applicable):
- Next approved action:
```

Keep canonical IDs and concise prompts, not credentials, tokens, signed URLs,
raw JSON, or unauthorised private media. Project systems with structured records
take precedence.

## QA and recovery

Before advancing, check subject/product identity, reference fidelity, required
text or absence of text, composition, motion continuity, audio/caption handoff,
rights/disclosure, and the deliverable's aspect ratio/duration. Inspect actual
media where available; if visual or audio inspection is unavailable, state that
the relevant QA remains unverified rather than calling it passed.

If submission status is uncertain, retain the allocation and inspect the provider
status/history path first. A retry requires evidence that the original did not
submit and a new explicit approval if the allocation changed.
