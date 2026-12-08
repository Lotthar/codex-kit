import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Keep specialized routing for short, affirmative, single-intent requests.
const openingPrefix = /^(?:(?:can|could|would) you\s+(?:please\s+)?|please\s+|molim te\s+)/iu;
const compoundAction = /(?:\b(?:and then|and|then|also)\b|(?<![\p{L}])(?:i|pa|zatim|onda|takođe|takodje)(?![\p{L}])|[.;!?])\s*(?:(?:please|molim te)\s+)?(?:add|assess|build|change|check|compare|create|debug|delete|deploy|design|diagnose|edit|extract|fix|implement|inspect|investigate|list|merge|publish|push|remove|review|run|summarize|test|trace|translate|update|verify|write|dodaj|izmijeni|izmeni|pokreni|objavi|postavi|prevedi|pregledaj|provjeri|proveri|sažmi|testiraj|ukloni)(?![\p{L}])/iu;
const negation = /(?<![\p{L}])(?:not|never|except|do not|don['’]t|without|nemoj|ne|nikad|bez|osim)(?![\p{L}])/iu;

export function promptRoute(prompt) {
  const text = prompt.trim().replace(openingPrefix, '');
  if (!text || text.length > 400 || /[\r\n]/.test(text) || compoundAction.test(text) || negation.test(text)) return 'orchestrator';
  if (/^(?:design|diagnose|debug|investigate|review|trace|analiziraj|dijagnostikuj|istraži|pregledaj)(?![\p{L}])/iu.test(text)
    && /(?<![\p{L}])(?:architecture|cross[- ]service|distributed|race condition|data loss|security-sensitive|high[- ]risk|arhitektur[auie]|gubitak podataka)(?![\p{L}])/iu.test(text)) return 'deep';
  if (/^(?:check|compare|inspect|review|test|verify|pregledaj|provjeri|proveri|uporedi|testiraj)(?![\p{L}])/iu.test(text)
    && /(?<![\p{L}])(?:screenshots?|visual regressions?|browser qa|layout|accessibility|raspored|pristupačnost|snimak ekrana)(?![\p{L}])/iu.test(text)) return 'visual';
  if (/^(?:summarize|extract|classify|format|translate|list|sažmi|sazmi|izdvoji|klasifikuj|formatiraj|prevedi|nabroj)(?![\p{L}])/iu.test(text)) return 'focused';
  return 'orchestrator';
}

const hints = {
  focused: 'Codex Kit routing: handle this focused request directly. If a separate evidence check is useful, prefer codex_kit_support or codex_kit_mapper.',
  visual: 'Codex Kit routing: use the configured browser or accessibility specialist when delegation adds value, and codex_kit_worker for a bounded patch.',
  deep: 'Codex Kit routing: keep integration with the parent. If an independent deep check can change the result, prefer codex_kit_escalation.'
};

const workflowHints = {
  plan: 'Consider /plan first: clarify the unsettled implementation choice and acceptance checks before editing.',
  goal: 'Consider /goal for this iterative task: state one verifiable finish line, constraints, and a stop condition.',
  schedule: 'A scheduled task fits recurring work better than /goal. Check cadence, execution environment, and permissions before setting one up.',
  direct: 'This looks small enough for one agent and one focused check. Suggest that simpler route, but honor an explicit delegation requirement.'
};

function workflowHint(prompt) {
  const text = prompt.trim().replace(openingPrefix, '');
  // This hook sees one prompt, not the full conversation or the active Goal.
  // Abstain on compound instructions, explicit skills/modes, quoted examples and opt-outs.
  if (!text || text.length > 300 || /[\r\n"'“”‘’\x60]/u.test(text)
    || /(?:^|\s)[/$][\w-]+/u.test(text) || compoundAction.test(text)
    || /\b(?:workflow tips|workflow advice|as planned|already approved|planning only|plan only|proceed as requested|continue as requested|example|dry run|must use)\b/iu.test(text)
    || /(?<![\p{L}])(?:bez savjeta|bez sugestija|primjer|primer|odobreni plan)(?![\p{L}])/iu.test(text)
    || negation.test(text.replace(/\bdok (?:svi |oba )?testovi ne prođu\b/iu, 'dok testovi prođu'))) return;

  if (/^(?:help me decide how to (?:implement|design|migrate|refactor|architect)|pomozi mi da odlučim kako da (?:implementiram|dizajniram|migriram|refaktorišem))(?![\p{L}])/iu.test(text)) return workflowHints.plan;
  if (/^(?:keep (?:fixing|debugging|optimizing|profiling)|(?:continue|iterate) (?:fixing|debugging|optimizing)|nastavi (?:da popravljaš|da optimizuješ|da otklanjaš))(?![\p{L}])/iu.test(text)
    && /(?:\buntil (?:the )?(?:(?:(?:focused|all|regression|unit) )?tests pass|build passes|benchmark (?:passes|meets)|p95 )|\bdok (?:svi |oba )?testovi (?:ne )?prođu\b)/iu.test(text)) return workflowHints.goal;
  if (/^(?:check|monitor|verify|provjeri|proveri|prati) (?:publication status|qa results|analytics|build status|test results|status objave|rezultate testova|analitiku|status builda)(?![\p{L}])/iu.test(text)
    && /(?:\b(?:daily|weekly|every (?:morning|evening|day|week|weekday|monday|[1-9][0-9]? hours?))\b|\bsvak[oi] (?:jutro|dan|ponedjeljak)\b|\b(?:svakodnevno|sedmično|nedjeljno)\b)/iu.test(text)
    && !/\b(?:in (?:a|the|this) (?:unit |integration )?test|in (?:a|the|this) (?:code|loop)|simulate|fixture)\b/iu.test(text)) return workflowHints.schedule;
  if (/^(?:(?:use|spawn|start) (?:[2-9]|[1-9][0-9]|two|three|four|five|multiple) sub[- ]?agents? to (?:fix|change|correct)|(?:koristi|pokreni) (?:[2-9]|[1-9][0-9]|dva|tri|četiri|više) subagent[ae]? da (?:ispraviš|popraviš|izmijeniš)) (?:one typo|a typo|a single label|jednu grešku u kucanju|jednu oznaku)(?![\p{L}])/iu.test(text)) return workflowHints.direct;
}

export function promptHookOutput(input) {
  if (input?.hook_event_name !== 'UserPromptSubmit' || typeof input.prompt !== 'string') return;
  // Native Plan mode is already a deliberate choice. Avoid nudges and specialist hints there.
  if (input.permission_mode === 'plan') return;
  const modeHint = workflowHint(input.prompt);
  const routingHint = hints[promptRoute(input.prompt)];
  if (!modeHint && !routingHint) return;
  const additionalContext = modeHint
    ? 'Codex Kit workflow suggestion: ' + modeHint + ' If the user has not already chosen a workflow for this request, make your whole reply one brief question: do they want to use the suggested workflow or proceed as requested? End the turn and wait for their explicit answer. Before they answer, do not call tools, inspect files, delegate, draft a plan, or start the task. Never activate another mode, Goal, or schedule just because this hint appeared.'
    : routingHint + ' Follow the user’s instructions and delegate only when authorized.';
  return { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let input;
  try { input = JSON.parse(readFileSync(0, 'utf8')); } catch { /* Skip malformed input without blocking Codex. */ }
  const output = promptHookOutput(input);
  if (output) process.stdout.write(JSON.stringify(output) + '\n');
}
