import { classifyEvidence, runWorkflow, type EvidenceDeclaration, type EvidenceInput, type EvidenceObservation,
  type WorkflowObservation, type WorkflowObserver } from '../../packages/outcome-core/src/public.js';

const expected = [{ id: 'registry', role: 'saved', count: 0 }] satisfies readonly EvidenceDeclaration[];
const registry = { id: 'registry', role: 'saved', status: 'ok', authorized: true,
  independentOfAction: true, scoped: true, fresh: true, complete: true, records: [] } satisfies EvidenceObservation;
const input = { journey: 'EXECUTED', expected, observations: [registry] } satisfies EvidenceInput;
classifyEvidence(input);

// @ts-expect-error source roles are an enumerated contract
const wrongRole: EvidenceDeclaration = { ...expected[0], role: 'filesystem' };
// @ts-expect-error nested values cannot be required scalar fields
const nestedField: EvidenceDeclaration = { ...expected[0], fields: { nested: { value: 1 } } };
// @ts-expect-error an available observation must declare completeness
const noCompleteness: EvidenceObservation = { id: 'registry', role: 'saved', status: 'ok', records: [] };
// @ts-expect-error an available UI observation must declare refresh
const noRefresh: EvidenceObservation = { ...registry, role: 'ui' };
// @ts-expect-error observed values must be scalar
const nestedRecord: EvidenceObservation = { ...registry, records: [{ nested: ['value'] }] };
// @ts-expect-error only explicit supported availability states
const badStatus: EvidenceObservation = { ...registry, status: 'pending' };
// @ts-expect-error observations cannot replace the declaration
const noContract: EvidenceInput = { journey: 'EXECUTED', observations: [registry] };

void runWorkflow({ expected, journey: async (signal) => ({ active: !signal.aborted }),
  observers: [{ id: 'registry', observe: ({ active }) => ({ ...registry, complete: active }) }],
  timeouts: { journeyMs: 100, observerMs: 50 } });
// @ts-expect-error returned evidence must explicitly attest scope
const missingScope: WorkflowObservation = { status: 'ok', records: [], authorized: true,
  independentOfAction: true, fresh: true, complete: true };
// @ts-expect-error observers receive the journey context type
const incompatible: WorkflowObserver<number> = { id: 'registry', observe: (value: string) => registry };
