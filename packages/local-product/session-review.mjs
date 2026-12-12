import { safeText } from './model-context.mjs';

const copy = (value, max, fallback) => safeText(value, max) ? value : fallback;
const code = (value, fallback = 'UNKNOWN') => typeof value === 'string' && /^[A-Z_]{1,64}$/u.test(value) ? value : fallback;
const uuid = (value) => typeof value === 'string' && /^[a-f0-9-]{36}$/u.test(value) ? value : null;
const evidenceState = ({ assessments }) => {
  if (assessments.some(({ check }) => check === 'MISMATCH')) return 'MISMATCH';
  if (!assessments.length || assessments.some(({ check }) => check === 'UNKNOWN')) return 'UNAVAILABLE';
  return 'MATCH';
};
const findings = {
  AMBIGUOUS_CONTROL: ['Several controls have the same accessible name.', 'Give equivalent-looking controls distinct, task-specific names.'],
  NAVIGATION_DEAD_END: ['No permitted action on this page advanced the testing objective.', 'Check whether the intended next step is visible and reachable within the reviewed permissions.'],
  UNEXPECTED_DIALOG: ['A dialog appeared on the explored path.', 'Check whether its purpose and dismissal action are clear.'],
  MISSING_CONTROL: ['The registered goal control was unavailable.', 'Check the access, data and page state required to show the control.'],
  REQUIRED_INPUT_PROBLEM: ['A declared required input was unavailable.', 'Check field labels, required state and the test fixture used to reach the form.'],
  READ_BOUNDARY_BLOCKED: ['A request fell outside the reviewed read boundary.', 'Review the needed route before authorizing a narrower follow-up session.'],
  BACKEND_OUTCOME_MISMATCH: ['Saved-state evidence contradicted the expected outcome.', 'Check whether the write saved the expected fields and created the expected number of matching records.'],
  MISSING_EVIDENCE: ['One or more required observations were unavailable.', 'Check observer access, fixture freshness and whether the read returns all matching records.'],
  REPRODUCIBLE_EXECUTION_FAILURE: ['An approved journey did not complete.', 'Replay the linked journey in an isolated environment and inspect the execution diagnostic.'],
  MISSING_COMPLETION_FEEDBACK: ['An approved journey did not observe its declared completion signal.', 'Check that the completion signal is visible, stable and accessible to the intended user.'],
  ACTION_FAILED: ['A permitted interaction could not be completed.', 'Check the observed control and reproduce the step with the same fixture.'],
};

export function sessionSummary(session) {
  return { sessionId: session.sessionId, objective: copy(session.objective, 280, 'Testing objective withheld'),
    persona: copy(session.persona, 40, 'Unknown'), status: code(session.status), attempts: session.attempts,
    candidateId: uuid(session.candidateId) };
}

export function sessionReview(session, candidate, reportEntries) {
  const linked = candidate ? reportEntries.filter(({ origin }) => origin?.candidateId === candidate.candidateId).slice(-12) : [];
  const observations = new Map(session.observations.map(({ revision, page, controls, actions }, index) => [revision, {
    number: index + 1,
    page: /^page-[1-9]\d?$/u.test(page) ? page : 'page unknown',
    controls: controls.filter(({ matches }) => matches > 1).map(({ label, matches }) =>
      ({ label: copy(label, 90, 'Control withheld'), matches })),
    availableActions: actions?.map(({ label }) => copy(label, 90, 'Control withheld')),
  }]));
  const grouped = new Map();
  for (const { code: key, kind, revision, runId } of session.findings) {
    const observation = observations.get(revision);
    if (!['observed', 'hypothesis', 'reproduced'].includes(kind) || !observation || !Object.hasOwn(findings, key)) continue;
    const { page, number } = observation;
    const controls = key === 'AMBIGUOUS_CONTROL' ? observation.controls : [];
    const recoveryActions = key === 'NAVIGATION_DEAD_END' && kind === 'observed' ? observation.availableActions : undefined;
    const linkedRun = uuid(runId);
    const fingerprint = JSON.stringify([key, kind, page, controls, recoveryActions, linkedRun]);
    const existing = grouped.get(fingerprint);
    if (existing) {
      if (!existing.observation.numbers.includes(number)) existing.observation.numbers.push(number);
      continue;
    }
    const [description, suggestion] = findings[key];
    grouped.set(fingerprint, { code: key, kind, description: kind === 'hypothesis' ? 'Possible issue to verify.' : description,
      suggestion, observation: { page, controls, numbers: [number], ...(recoveryActions ? { recoveryActions } : {}) }, runId: linkedRun });
  }
  return {
    version: 1,
    ...sessionSummary(session),
    executionState: candidate?.state ?? 'UNTESTED',
    timeline: session.timeline.map(({ revision, outcome, action }) => ({
      event: code(outcome), page: observations.get(revision)?.page ?? null,
      observation: observations.get(revision)?.number ?? null,
      action: action ? copy(action.label, 90, 'Control withheld') : null,
    })),
    findings: [...grouped.values()],
    runs: linked.map(({ report, execution }) => ({
      runId: report.metadata.runId, verdict: report.decision.verdict, journey: report.journey,
      evidenceState: evidenceState(report.decision), reason: report.decision.reason,
      executionDiagnostic: execution ? { action: execution.action, reason: execution.reason, step: execution.step } : null,
      sources: report.decision.assessments.map(({ ref, role, check, reason }) => ({ ref, role, check, reason })),
    })),
    reproduction: [
      'Open the same authorized test project and prepare a fresh synthetic fixture.',
      ...session.timeline.filter(({ action, outcome }) => action && outcome === 'EXECUTED')
        .map(({ action, revision }) => 'Activate the reviewed control named ' + copy(action.label, 90, 'Control withheld') +
          '. The resulting observation was ' + (observations.get(revision)?.page ?? 'unavailable') + '.'),
      ...(candidate ? ['Open the linked candidate. Review the current permissions, synthetic inputs and evidence, then approve a fresh run.'] : []),
    ],
    limitations: [
      'Direct observations describe the explored path. Hypotheses need verification.',
      'An approved execution and its business verdict are separate. A success message does not verify saved state.',
      'A matching read establishes the configured, scoped evidence only. Unavailable required evidence is inconclusive.',
    ],
  };
}
