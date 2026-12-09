import { classifyOutcome } from './index.ts';
import type { Check, Fields, Journey, Verdict } from './index.js';

export type EvidenceRole = 'ui' | 'saved';
export type EvidenceDeclaration = Readonly<{
  id: string;
  role: EvidenceRole;
  count: number;
  fields?: Fields;
}>;

type ObservationBase = Readonly<{
  id: string;
  role: EvidenceRole;
}>;

export type EvidenceObservation = ObservationBase & (
  | Readonly<{ status: 'unavailable' | 'unauthorized' | 'malformed' }>
  | (Readonly<{
      status: 'ok';
      authorized: boolean;
      independentOfAction: boolean;
      scoped: boolean;
      fresh: boolean;
      complete: boolean;
      records: readonly Fields[];
    }> & (Readonly<{ role: 'ui'; refreshed: boolean }> | Readonly<{ role: 'saved' }>))
);

export type EvidenceInput = Readonly<{
  journey: Journey;
  expected: readonly EvidenceDeclaration[];
  observations: readonly EvidenceObservation[];
}>;

/** One-based position in the declared contract. Map to local labels outside the classifier. */
export type EvidenceReference = `source-${number}`;
export type EvidenceSourceReason =
  | 'SOURCE_MATCHED' | 'SOURCE_MISSING' | 'SOURCE_DUPLICATE' | 'SOURCE_UNAVAILABLE'
  | 'SOURCE_UNAUTHORIZED' | 'SOURCE_NOT_INDEPENDENT' | 'SOURCE_UNSCOPED' | 'SOURCE_STALE'
  | 'SOURCE_INCOMPLETE' | 'UI_NOT_REFRESHED' | 'SOURCE_INVALID'
  | 'SOURCE_COUNT_MISMATCH' | 'SOURCE_FIELD_MISSING' | 'SOURCE_FIELD_MISMATCH';
export type EvidenceReason = EvidenceSourceReason | 'INVALID_INPUT' | 'INVALID_JOURNEY' | 'JOURNEY_UNTESTED'
  | 'INVALID_CONTRACT' | 'DUPLICATE_DECLARATION' | 'INVALID_OBSERVATIONS' | 'UNEXPECTED_OBSERVATION'
  | 'ALL_REQUIRED_EVIDENCE_MATCHED';

export type EvidenceAssessment = Readonly<{
  ref: EvidenceReference;
  role: EvidenceRole;
  check: Check;
  reason: EvidenceSourceReason;
}>;

export type EvidenceDecision = Readonly<{
  verdict: Verdict;
  journey: Journey;
  reason: EvidenceReason;
  source: EvidenceReference | null;
  assessments: readonly EvidenceAssessment[];
}>;

type Data = Record<string, unknown>;

function own(record: object, key: PropertyKey): unknown {
  return Object.getOwnPropertyDescriptor(record, key)?.value;
}

function data(value: unknown): value is Data {
  if (value === null || typeof value !== 'object') return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return (prototype === null || prototype === Object.prototype) && Reflect.ownKeys(value).every((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return typeof key === 'string' && descriptor?.enumerable && Object.hasOwn(descriptor, 'value');
  });
}

function dense(value: unknown): unknown[] | null {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
      Reflect.ownKeys(value).length !== value.length + 1) return null;
  const values: unknown[] = [];
  for (let index = 0; index < value.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, index);
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return null;
    values.push(descriptor.value);
  }
  return values;
}

function legacyRead(count: number, fields: unknown, records: unknown) {
  // Reuse the frozen classifier's scalar and row checks without altering the study source.
  return classifyOutcome({ journey: 'EXECUTED', expected: { count, savedFields: fields },
    saved: { status: 'ok', authorized: true, independentOfAction: true, records } });
}

function scalarFields(value: unknown): value is Fields {
  return data(value) && legacyRead(0, value, []).reason !== 'INVALID_CONTRACT';
}

function declarations(raw: unknown): EvidenceDeclaration[] | 'INVALID_CONTRACT' | 'DUPLICATE_DECLARATION' {
  const items = dense(raw);
  if (!items?.length) return 'INVALID_CONTRACT';
  const result: EvidenceDeclaration[] = [];
  const ids = new Set<string>();
  for (const item of items) {
    if (!data(item)) return 'INVALID_CONTRACT';
    const id = own(item, 'id');
    const role = own(item, 'role');
    const count = own(item, 'count');
    const fields = Object.hasOwn(item, 'fields') ? own(item, 'fields') : {};
    if (typeof id !== 'string' || !id.trim() || (role !== 'ui' && role !== 'saved') ||
        typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0 ||
        !scalarFields(fields)) return 'INVALID_CONTRACT';
    if (ids.has(id)) return 'DUPLICATE_DECLARATION';
    ids.add(id);
    result.push({ id, role, count, fields });
  }
  return result;
}

function assess(declared: EvidenceDeclaration, raw: unknown): Pick<EvidenceAssessment, 'check' | 'reason'> {
  const unknown = (reason: EvidenceSourceReason) => ({ check: 'UNKNOWN' as const, reason });
  if (raw === undefined) return unknown('SOURCE_MISSING');
  if (!data(raw) || own(raw, 'role') !== declared.role) return unknown('SOURCE_INVALID');
  const status = own(raw, 'status');
  if (status === 'unavailable') return unknown('SOURCE_UNAVAILABLE');
  if (status === 'unauthorized') return unknown('SOURCE_UNAUTHORIZED');
  if (status !== 'ok') return unknown('SOURCE_INVALID');
  if (own(raw, 'authorized') !== true) return unknown('SOURCE_UNAUTHORIZED');
  if (own(raw, 'independentOfAction') !== true) return unknown('SOURCE_NOT_INDEPENDENT');
  if (own(raw, 'scoped') !== true) return unknown('SOURCE_UNSCOPED');
  if (own(raw, 'fresh') !== true) return unknown('SOURCE_STALE');
  if (own(raw, 'complete') !== true) return unknown('SOURCE_INCOMPLETE');
  if (declared.role === 'ui' && own(raw, 'refreshed') !== true) return unknown('UI_NOT_REFRESHED');

  const rows = dense(own(raw, 'records'));
  if (!rows || !rows.every(scalarFields)) return unknown('SOURCE_INVALID');
  const fields = declared.fields ?? {};
  // Validate count-only rows with the shared validator's empty contract. The new API
  // permits positive counts without fields, so compare the declared count separately.
  const countOnly = Object.keys(fields).length === 0;
  const read = legacyRead(countOnly ? 0 : declared.count, fields, rows);
  if (read.checks.saved === 'UNKNOWN') {
    return unknown(read.reason === 'READ_FIELD_MISSING' ? 'SOURCE_FIELD_MISSING' : 'SOURCE_INVALID');
  }
  if (rows.length !== declared.count) return { check: 'MISMATCH', reason: 'SOURCE_COUNT_MISMATCH' };
  if (read.reason === 'READ_FIELD_MISMATCH') return { check: 'MISMATCH', reason: 'SOURCE_FIELD_MISMATCH' };
  return { check: 'MATCH', reason: 'SOURCE_MATCHED' };
}

function decide(input: unknown): EvidenceDecision {
  const validInput = data(input);
  const journey = validInput ? own(input, 'journey') : undefined;
  if (!validInput || (journey !== 'EXECUTED' && journey !== 'UNTESTED')) {
    return { verdict: 'INCONCLUSIVE', journey: 'UNTESTED', reason: 'INVALID_JOURNEY', source: null, assessments: [] };
  }
  const assessments: EvidenceAssessment[] = [];
  const finish = (verdict: Verdict, reason: EvidenceReason, source: EvidenceReference | null = null): EvidenceDecision =>
    ({ verdict, journey, reason, source, assessments });
  if (journey === 'UNTESTED') return finish('INCONCLUSIVE', 'JOURNEY_UNTESTED');
  const expected = declarations(own(input, 'expected'));
  if (typeof expected === 'string') return finish('INCONCLUSIVE', expected);

  const raw = dense(own(input, 'observations'));
  const known = new Set(expected.map(({ id }) => id));
  const byId = new Map<string, unknown>();
  const duplicates = new Set<string>();
  let malformed = raw === null;
  let unexpected = false;
  for (const observation of raw ?? []) {
    // Read identity without evaluating accessors so invalid entries can never verify a source.
    const id = observation !== null && typeof observation === 'object' ? own(observation, 'id') : undefined;
    if (typeof id !== 'string' || !id.trim()) malformed = true;
    else if (!known.has(id)) unexpected = true;
    else if (byId.has(id)) duplicates.add(id);
    else byId.set(id, observation);
  }
  expected.forEach((declaration, index) => {
    const assessment = duplicates.has(declaration.id)
      ? { check: 'UNKNOWN', reason: 'SOURCE_DUPLICATE' } as const
      : assess(declaration, byId.get(declaration.id));
    assessments.push({ ref: `source-${index + 1}`, role: declaration.role, ...assessment });
  });

  const savedMismatch = assessments.find(({ role, check }) => role === 'saved' && check === 'MISMATCH');
  if (savedMismatch) return finish('FAIL', savedMismatch.reason, savedMismatch.ref);
  if (malformed) return finish('INCONCLUSIVE', 'INVALID_OBSERVATIONS');
  if (unexpected) return finish('INCONCLUSIVE', 'UNEXPECTED_OBSERVATION');
  const unknown = assessments.find(({ role, check }) => role === 'saved' && check === 'UNKNOWN') ??
    assessments.find(({ check }) => check === 'UNKNOWN');
  if (unknown) return finish('INCONCLUSIVE', unknown.reason, unknown.ref);
  const mismatch = assessments.find(({ check }) => check === 'MISMATCH');
  if (mismatch) return finish('FAIL', mismatch.reason, mismatch.ref);
  return finish('PASS', 'ALL_REQUIRED_EVIDENCE_MATCHED');
}

/** Classify supplied evidence only. Attestations must come from the caller's authorized test. */
export function classifyEvidence(input: unknown): EvidenceDecision {
  try {
    return decide(input);
  } catch {
    // A hostile object can throw during reflection. Never disclose its error or partial evidence.
    return { verdict: 'INCONCLUSIVE', journey: 'UNTESTED', reason: 'INVALID_INPUT', source: null, assessments: [] };
  }
}
