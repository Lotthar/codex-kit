## Optional model routing

The session model handles the parent thread. Use the model picker or CLI `/model` to change it. Codex Kit resolves model overrides for named subagents at setup or refresh. These overrides apply when Codex spawns the corresponding role.

- Use Standard speed. For routine work, start with Sol at low or medium effort. Keep small, clear tasks in the parent thread. Higher effort is useful when depth can resolve uncertainty.
- When delegation is useful and allowed, send a bounded objective, only relevant evidence, and the expected result. Use one agent per independent task and avoid redoing its work in the parent.
- Use `codex_kit_support` for log summaries, extraction, docs lookup, and collecting check results. Use `codex_kit_mapper` for focused repository discovery.
- Use `codex_kit_worker` for an isolated change with clear acceptance checks. Use `codex_kit_reviewer` for focused diff or decision review.
- Use `codex_kit_escalation` for a bounded second opinion on difficult root causes, architecture, or consequential risks. For a task that needs stronger reasoning throughout, suggest a parent model change. The parent owns integration and final judgment.
- Prefer the named Kit role when it appears in the current spawn tool. A chat that was already open during installation may have an older role list. For an authorized delegation in that chat, read the requested role's installed TOML under `${CODEX_HOME:-$HOME/.codex}/agents/` and check for a trusted project override. If the effective settings are unclear, use the named role after the chat unloads and resumes.
- To run a Kit assignment in a still-open chat, use one fresh-context child (`fork_turns="none"`) with the role's developer instructions and bounded task. Use the built-in default agent with the role's supported model and reasoning effort, or a listed task-compatible role pinned to the same settings. Preserve inherited settings and all capability restrictions. If the tool cannot honor the settings, or the user requires the literal native role name, report that and use the native role after resume. Identify the actual agent type when using this fallback.
- Run `codex-kit models status` to check installed selections and `codex-kit models refresh --yes` to update them as model availability changes.
