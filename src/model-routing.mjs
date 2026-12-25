import { createHash } from 'node:crypto';
import { join } from 'node:path';

export const modelRoutingStatePath = (home) => join(home, '.codex-kit', 'model-routing.json');

const sol = ['gpt-6.2-sol', 'gpt-6.1-sol', 'gpt-6-sol', 'gpt-5.6-sol', 'gpt-5.5', 'gpt-5.4'];
const terra = ['gpt-6.1-terra', 'gpt-5.6-terra', ...sol];
const luna = ['gpt-6-luna', 'gpt-5.6-luna', 'gpt-5.4-mini', ...terra];
const astra = ['gpt-6.2-astra', 'gpt-6-astra', ...sol];

const roles = [
  {
    id: 'orchestrator',
    target: 'codex-kit-orchestrator.config.toml',
    candidates: sol,
    effort: 'medium'
  },
  {
    id: 'implementation',
    target: 'codex-kit-implementation.config.toml',
    candidates: sol,
    effort: 'medium'
  },
  { id: 'focused', target: 'codex-kit-focused.config.toml', candidates: luna, effort: 'low' },
  { id: 'visual', target: 'codex-kit-visual.config.toml', candidates: terra, effort: 'medium' },
  { id: 'deep', target: 'codex-kit-deep.config.toml', candidates: astra, effort: 'high' },
  {
    id: 'mapper',
    target: 'agents/codex_kit_mapper.toml',
    candidates: luna,
    effort: 'medium',
    sandbox: 'read-only',
    description:
      'Maps one code path before a change and returns the smallest useful file, symbol, and test map.'
  },
  {
    id: 'worker',
    target: 'agents/codex_kit_worker.toml',
    candidates: terra,
    effort: 'medium',
    sandbox: 'workspace-write',
    description:
      'Implements and tests one approved, non-overlapping slice in explicitly owned files.'
  },
  {
    id: 'reviewer',
    target: 'agents/codex_kit_reviewer.toml',
    candidates: sol,
    effort: 'medium',
    sandbox: 'read-only',
    description:
      'Reviews a named plan or diff and returns evidence-backed findings without editing.'
  },
  {
    id: 'plan_guard',
    target: 'agents/codex_kit_plan_guard.toml',
    candidates: sol,
    effort: 'medium',
    sandbox: 'read-only',
    description:
      'Checks each approved acceptance criterion against the candidate diff and proof; reports missing scope and unverified work.'
  },
  {
    id: 'clean_code',
    target: 'agents/codex_kit_clean_code.toml',
    candidates: luna,
    effort: 'medium',
    sandbox: 'read-only',
    description:
      'Checks changed code for concrete maintainability issues without re-reviewing correctness or product scope.'
  },
  {
    id: 'planning_acceptance',
    target: 'agents/codex_kit_planning_acceptance.toml',
    candidates: luna,
    effort: 'medium',
    sandbox: 'read-only',
    description:
      'Translates planning requirements into observable acceptance checks, negative cases, and rollout safeguards without choosing the design.'
  },
  {
    id: 'planning_architect',
    target: 'agents/codex_kit_planning_architect.toml',
    candidates: sol,
    effort: 'high',
    sandbox: 'read-only',
    description:
      'Compares viable designs and drafts the smallest complete implementation plan from discovery and acceptance evidence.'
  },
  {
    id: 'planning_reviewer',
    target: 'agents/codex_kit_planning_reviewer.toml',
    candidates: ['gpt-6.3-astra', ...astra, ...terra, ...luna],
    effort: 'high',
    sandbox: 'read-only',
    description:
      'Independently challenges a frozen planning revision for missing requirements, false assumptions, risky sequencing and inadequate proof.'
  },
  {
    id: 'support',
    target: 'agents/codex_kit_support.toml',
    candidates: luna,
    effort: 'low',
    sandbox: 'read-only',
    description:
      'Answers one factual question from existing logs, documents, or test results without running checks.'
  },
  {
    id: 'escalation',
    target: 'agents/codex_kit_escalation.toml',
    candidates: astra,
    effort: 'high',
    sandbox: 'read-only',
    description:
      'Compares remaining hypotheses for one consequential decision after the initial investigation.'
  },
  {
    id: 'validation',
    name: 'validation_runner',
    target: 'agents/validation_runner.toml',
    candidates: luna,
    effort: 'low',
    sandbox: 'read-only',
    description:
      'Runs one safe local reproduction or acceptance check and reports command, exit status, and evidence.'
  }
];

const quote = (value) => JSON.stringify(value);
const hash = (content) => createHash('sha256').update(content).digest('hex');

export function parseModelCatalog(output) {
  try {
    const parsed = JSON.parse(String(output).slice(String(output).indexOf('{')));
    if (!Array.isArray(parsed.models)) throw new Error('missing models');
    return parsed.models.filter(
      (model) => typeof model?.slug === 'string' && !['hide', 'hidden'].includes(model.visibility)
    );
  } catch {
    return null;
  }
}

function select(role, catalog) {
  if (!catalog) return { model: null, effort: null, source: 'inherit' };
  const model = role.candidates
    .map((candidate) => catalog.find((item) => item.slug === candidate))
    .find(Boolean);
  if (!model) return { model: null, effort: null, source: 'inherit' };
  const supported = new Set((model.supported_reasoning_levels ?? []).map((item) => item.effort));
  return {
    model: model.slug,
    effort: supported.has(role.effort) ? role.effort : null,
    source: 'catalog'
  };
}

const roleBoundaries = {
  mapper:
    'Return relevant files and symbols, the nearest test, constraints, actual manifest/lock/config/runtime evidence and rule-cache status, and one open assumption. Do not patch, widen the search unnecessarily, or repeat the parent’s discovery.',
  worker:
    'Keep changed code readable: focused responsibilities, domain names, direct control flow, justified nested loops, explicit boundaries and no speculative abstraction. Run the repo-pinned formatter and relevant tests; preserve partial staging and behavior. Apply the approved version-matched project rule IDs and report the checks; preserve the supplied stack and rules fingerprints. Return the change summary and focused test results. Stop if the work needs a shared contract, lockfile, or another worker’s files outside your assignment.',
  reviewer:
    'Report findings first with severity, path and line, consequence, and how to verify. For the implementation workflow, independently return the candidate fingerprint and PASS, BLOCK or UNVERIFIED. Review correctness, regressions, changed contracts and missing behavioral coverage. Do not edit or start an unrelated investigation.',
  plan_guard:
    'Audit only plan coverage and scope, including applicable frozen project rule checks where approved. Return one status and evidence per criterion, candidate fingerprint, and PASS, BLOCK or UNVERIFIED. Do not treat a stub, mock or green unrelated suite as acceptance.',
  clean_code:
    'Audit only concrete maintainability problems in the candidate: mixed responsibilities, long or dense functions, unclear names, deep nesting and nested loops, duplicated policy, coupling and needless abstraction. Use roughly 40 logical lines or three nesting levels as review triggers, not automatic violations; document genuine algorithmic or security-boundary exceptions. Block concrete problems, not style, and never demand mechanical extraction or behavior changes. Verify the same supplied project-specific rule IDs, stack fingerprint and exact rule-document hash against the candidate. Challenge the supplied scoped design rationale, dependency direction, relevant SOLID principles, and unjustified patterns or abstractions. Do not require a pattern by framework name alone. Record examined IDs plus concrete file/line evidence and any unverified rule. Return candidate fingerprint, findings with file/line and consequence, and PASS, BLOCK or UNVERIFIED. A passing formatter or inventory is not proof. Do not duplicate correctness or plan checks.',
  planning_acceptance:
    'Map each requirement and applicable version-matched project rule ID to observable success, failure cases and proof, including data safety, deployment or rollback only where relevant. Label missing evidence and distinguish existing checks from proposed checks. Do not choose the design or run anything state-changing.',
  planning_architect:
    'Use the mapper and acceptance receipts, including frozen applicable project rule IDs and evidence. Compare realistic options against actual stack and constraints, apply SOLID contextually, record chosen/rejected patterns and verification, prefer the smallest complete approach, and return ordered slices, constraints, dependencies, risks and verification keyed by requirement ID. Do not assume unresolved material user decisions or edit files.',
  planning_reviewer:
    'Review the supplied exact revision against the original brief and IDs, including relevant rule scope and version/evidence compatibility. Return the revision, blocking findings with concrete consequence and proposed check, and PASS, BLOCK or UNVERIFIED. Challenge scope, evidence, dependency direction, chosen/rejected design alternatives and unnecessary complexity. Do not redraft or edit the plan.',
  support:
    'Return a source pointer and confidence. Do not execute a reproduction or propose a patch; send fresh checks to the validation runner.',
  escalation:
    'Compare hypotheses, the evidence that separates them, and what would change the recommendation. Do not repeat a full audit or an ordinary diff review.',
  validation:
    'Use an existing safe local fixture. Report the exact command, exit status, artifact or blocker. Do not edit code or tests, install dependencies, or use production.'
};

function agentInstructions(role) {
  const nested = ['worker', 'reviewer', 'plan_guard', 'clean_code'].includes(role.id)
    ? 'No child unless the parent explicitly confirms the dedicated implementation profile and assigns a bounded independent question. Then at most one read-only support or validation leaf; never delegate edits or a required verdict.'
    : 'Do not spawn children.';
  const readOnly =
    role.sandbox === 'read-only'
      ? '\n- Keep your work read-only. Do not modify files or external state.'
      : '';
  return `You are the ${role.name ?? `codex_kit_${role.id}`} agent.\n\n- Work only on the bounded task delegated by the parent.${readOnly}\n- ${roleBoundaries[role.id]}\n- Follow repository instructions. ${nested} The parent owns decisions, integration, and the final report.`;
}

function render(role, selection) {
  const model = selection.model ? `model = ${quote(selection.model)}\n` : '';
  const effort = selection.effort ? `model_reasoning_effort = ${quote(selection.effort)}\n` : '';
  if (!role.sandbox) {
    const agentLimits =
      role.id === 'implementation'
        ? '[agents]\nmax_threads = 6\nmax_depth = 2\ninterrupt_message = true\n'
        : role.id === 'orchestrator'
          ? '[agents]\nmax_threads = 6\nmax_depth = 1\ninterrupt_message = true\n'
          : '';
    return `# Managed by Codex Kit. Refresh with: codex-kit models refresh --yes\n${model}${effort}service_tier = "default"\n${agentLimits}`;
  }
  return `# Managed by Codex Kit. Refresh with: codex-kit models refresh --yes\nname = ${quote(role.name ?? `codex_kit_${role.id}`)}\ndescription = ${quote(role.description)}\n${model}${effort}sandbox_mode = ${quote(role.sandbox)}\n\ndeveloper_instructions = \"\"\"\n${agentInstructions(role)}\n\"\"\"\n`;
}

export function renderPinnedAgent(id, model, effort) {
  const role = roles.find((candidate) => candidate.id === id && candidate.sandbox);
  if (!role) throw new Error('Unknown agent role: ' + id);
  const selection = {
    model: model ?? null,
    effort: effort ?? null,
    source: model ? 'pinned' : 'inherit'
  };
  const content = render(role, selection);
  return { id, target: role.target, ...selection, content, hash: hash(content) };
}

export function resolveModelRouting(catalog) {
  const source = catalog ? 'runtime-catalog' : 'inherit';
  const worker = select(
    roles.find(({ id }) => id === 'worker'),
    catalog
  );
  const architect = select(
    roles.find(({ id }) => id === 'planning_architect'),
    catalog
  );
  const assets = roles.map((role) => {
    const distinctFrom =
      role.id === 'reviewer'
        ? worker.model
        : role.id === 'planning_reviewer'
          ? architect.model
          : null;
    const eligible = distinctFrom ? catalog.filter(({ slug }) => slug !== distinctFrom) : catalog;
    const selection = select(role, eligible);
    const content = render(role, selection);
    return { id: role.id, target: role.target, ...selection, content, hash: hash(content) };
  });
  return { schemaVersion: 1, source, assets };
}

export function routingActions(routing, state = 'planned') {
  return routing.assets.map((asset) => ({
    state,
    label: `provision model role ${asset.id}`,
    detail: asset.model
      ? `${asset.model}${asset.effort ? ` (${asset.effort})` : ''}`
      : 'inherit current Codex model',
    scope: 'global',
    reversibility: 'full'
  }));
}

export function routingSummary(routing) {
  return {
    source: routing.source,
    roles: routing.assets.map(({ id, target, model, effort, source }) => ({
      id,
      target,
      model,
      effort,
      source
    }))
  };
}
