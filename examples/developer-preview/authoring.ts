import { classifyOutcome, type ExpectedOutcome, type OutcomeDecision, type OutcomeInput,
  type Reason, type SavedObservation, type UiObservation, type Verdict } from './vendor/userx.ts';

const expected = { count: 1, savedFields: { title: 'Task', visible: true }, uiFields: { title: 'Task' } } satisfies ExpectedOutcome;
const ui: UiObservation = { refreshed: true, records: [{ title: 'Task' }] };
const saved: SavedObservation = { status: 'ok', authorized: true, independentOfAction: true,
  records: [{ title: 'Task', visible: true }] };
const valid: OutcomeInput = { journey: 'EXECUTED', expected, ui, saved };
const decision: OutcomeDecision = classifyOutcome(valid);
const verdict: Verdict = decision.verdict;
const reason: Reason = decision.reason;
const unknownEvidence: unknown = null;
classifyOutcome(unknownEvidence);

// @ts-expect-error nested values are not scalar
const nested: ExpectedOutcome = { count: 1, savedFields: { owner: { id: 'u1' } } };
// @ts-expect-error unknown saved status
const status: SavedObservation = { ...saved, status: 'pending' };
// @ts-expect-error unknown journey state
const journey: OutcomeInput = { ...valid, journey: 'PENDING' };
// @ts-expect-error observation envelope requires records
const incomplete: UiObservation = { refreshed: true };
// @ts-expect-error refreshed is a boolean
const malformed: OutcomeInput = { ...valid, ui: { refreshed: 'true', records: [] } };
// @ts-expect-error undefined is not a scalar
const invalidField: ExpectedOutcome = { count: 1, savedFields: { marker: undefined } };
