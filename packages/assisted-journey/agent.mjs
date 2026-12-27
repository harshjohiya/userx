const profiles = Object.freeze({
  'first-time': { knowledge: 'No prior knowledge of the application.', approach: 'Prefer labeled forms and visible next steps.' },
  'non-technical': { knowledge: 'Recognizes everyday task language.', approach: 'Prefer plain-language links and avoid administrative surfaces.' },
  experienced: { knowledge: 'Knows common application navigation patterns.', approach: 'Prefer a direct route to the goal.' },
});

const stopWords = new Set(['the', 'and', 'then', 'with', 'for', 'from', 'one', 'user', 'first', 'should', 'verify', 'check', 'synthetic', 'saved']);
const verbs = new Set(['create', 'add', 'upload', 'edit', 'update', 'delete', 'remove', 'submit']);
const normal = (word) => word.length > 3 ? word.replace(/s$/u, '') : word;
export const goalTerms = (text) => new Set((text.toLowerCase().match(/[a-z0-9]+/gu) ?? [])
  .filter((word) => word.length > 2 && !stopWords.has(word)).map(normal));

export function persona(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('INVALID_COMMAND');
  if (Object.hasOwn(profiles, raw.kind) && Object.keys(raw).length === 1) return { kind: raw.kind, ...profiles[raw.kind] };
  if (raw.kind !== 'custom' || Object.keys(raw).length !== 3 ||
      ![raw.knowledge, raw.approach].every((value) => typeof value === 'string' && value.trim() &&
        value.length <= 160 && !/[\x00-\x1f\x7f]/u.test(value))) throw new Error('INVALID_COMMAND');
  return { kind: raw.kind, knowledge: raw.knowledge, approach: raw.approach };
}

const findingsFor = ({ controls, validation, navigation = [] }, ref) => {
  const findings = [];
  const add = (category, code, detail) => findings.push({ category, code, ref, detail });
  if (controls.some(({ locatorMatches }) => locatorMatches > 1)) {
    add('observed', 'AMBIGUOUS_CONTROL', 'Multiple accessible controls share a role and name. Open the page and inspect their roles and labels.');
  }
  if (controls.some(({ field, required, locator, selector }) => field && required && !locator && !selector)) {
    add('observed', 'REQUIRED_FIELD_UNRESOLVED', 'A required visible field has no unique supported locator. Inspect its form before approval.');
  }
  if (controls.some(({ submit, disabled }) => submit && disabled)) add('observed', 'DISABLED_ENTRY', 'A visible form submit is disabled. Inspect its prerequisites on the discovered page.');
  if (validation.length) add('observed', 'VISIBLE_VALIDATION', 'The page displays validation or alert text before any submitted action. Inspect the application map for the observed message.');
  if (navigation.some((item, index) => item.label && navigation.slice(index + 1).some((other) =>
    other.label === item.label && other.path !== item.path))) {
    add('observed', 'AMBIGUOUS_NAVIGATION', 'A visible link label leads to several permitted pages. Inspect its destinations.');
  }
  if (controls.some(({ submit }) => submit)) add('hypothesis', 'COMPLETION_FEEDBACK_UNVERIFIED',
    'Verify that the approved action visibly confirms completion, then check refreshed UI and independently saved state.');
  return findings;
};

export function goalExplorer(objective, profile) {
  const goal = goalTerms(objective);
  const mutations = (objective.toLowerCase().match(/\b[a-z]+\b/gu) ?? []).filter((word) => verbs.has(word));
  const writeGoal = mutations.length > 0;
  const complex = mutations.length > 1;
  const rank = (text) => [...goalTerms(text)].filter((term) => goal.has(term)).length;
  const timeline = [];
  const findings = [];
  let status = 'exploring';
  return {
    get stopped() { return status !== 'exploring'; },
    opened(path) {
      timeline.push({ event: 'navigate', ref: 'page-' + (timeline.filter(({ event }) => event === 'navigate').length + 1), path });
    },
    observe(page) {
      const ref = timeline.at(-1).ref;
      const candidates = page.controls.filter(({ disabled, locator, name, submit }) => !disabled && locator && rank(name) > 0 &&
        (writeGoal ? submit : !submit && ['heading', 'link'].includes(locator.role)));
      timeline.push({ event: 'observe', ref, controls: page.controls.length, choices: candidates.length });
      findings.push(...findingsFor(page, ref));
      const ready = candidates.length === 1 && !page.controls.some(({ required, form, locator, selector, disabled }) =>
        writeGoal && form === candidates[0].form && required && (disabled || (!locator && !selector)));
      if (complex) status = 'unsupported-mutations';
      else if (ready) status = writeGoal ? 'workflow-entry-found' : 'visible-goal-found';
      const avoided = profile.kind === 'non-technical' ? new Set(['admin', 'administration', 'api', 'developer', 'advanced']) :
        profile.kind === 'custom' ? goalTerms(/\bavoid ([^.]+)(?:\.|$)/iu.exec(profile.approach)?.[1] ?? '') : new Set();
      const knowledge = profile.kind === 'custom' ? goalTerms(profile.knowledge) : new Set();
      const navigation = (page.navigation ?? []).map((link) => {
        const terms = [...goalTerms(link.label + ' ' + link.path)];
        return { link, avoided: terms.some((term) => avoided.has(term)), familiar: terms.some((term) => knowledge.has(term)) };
      });
      return navigation.filter((entry) => profile.kind !== 'custom' || !entry.avoided)
        .sort((a, b) => priority(b) - priority(a)).map(({ link }) => link.path);

      function priority({ link, avoided, familiar }) {
        return 3 * rank(link.label + ' ' + link.path) + (profile.kind === 'experienced' ? 0 : Number(Boolean(link.label))) -
          5 * Number(avoided) + Number(familiar);
      }
    },
    failure() { timeline.push({ event: 'unavailable', ref: timeline.at(-1).ref }); },
    finish(limited) {
      if (status === 'exploring') status = limited ? 'budget-exhausted' : 'blocked';
      if (status === 'blocked' || status === 'unsupported-mutations') findings.push({ category: 'observed', code: 'UNRESOLVED_PREREQUISITES',
        ref: null, detail: status === 'blocked' ? 'No unique supported target satisfied the objective within the mapped pages.' :
          'The objective calls for multiple mutations. Split the investigation into separately approved single-write journeys.' });
      if (writeGoal) findings.push({ category: 'hypothesis', code: 'EVIDENCE_REQUIRED', ref: null,
        detail: 'Register refreshed UI and independent saved-state observers scoped to the synthetic run.' });
      return { status, persona: profile.kind, timeline: [...timeline, { event: 'stop', reason: status }], findings: findings.slice(0, 24) };
    },
  };
}

export const redactAgent = (run) => ({
  status: run.status, persona: run.persona,
  timeline: run.timeline.map(({ path: _path, ...event }) => event),
  findings: run.findings,
});

export function outcomeFindings(reports) {
  return reports.flatMap((report) => report.decision.assessments.flatMap(({ ref, role, reason }) => {
    const detail = role === 'saved' && reason === 'SOURCE_COUNT_MISMATCH' ? 'The independent saved count differed from the contract. Check for missing or duplicate records.' :
      role === 'saved' && reason === 'SOURCE_FIELD_MISMATCH' ? 'The independent saved fields differed from the contract. Inspect the field diagnostics.' :
      role === 'saved' && reason === 'SOURCE_UNAVAILABLE' ? 'The independent saved-state observer was unavailable.' : null;
    return detail ? [{ category: 'reproduced', ref, code: reason, detail, runId: report.metadata?.runId }] : [];
  })).slice(-24);
}
