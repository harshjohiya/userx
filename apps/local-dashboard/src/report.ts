export const MAX_REPORT_BYTES = 1_048_576;
const MAX_SOURCES = 256;

const configurations = ['VALID', 'INVALID_CONTRACT', 'INVALID_EXECUTION', 'INVALID_OBSERVERS'] as const;
const journeys = ['COMPLETED', 'FAILED', 'TIMED_OUT', 'CANCELLED', 'NOT_RUN'] as const;
const statuses = ['COLLECTED', 'UNAVAILABLE', 'UNAUTHORIZED', 'MALFORMED', 'INCOMPLETE',
  'MISSING', 'ERROR', 'TIMED_OUT', 'CANCELLED', 'NOT_RUN'] as const;
const verdicts = ['PASS', 'FAIL', 'INCONCLUSIVE'] as const;
const checks = ['MATCH', 'MISMATCH', 'UNKNOWN'] as const;

export const sourceReasons = {
  SOURCE_MATCHED: 'The observation matched its declared count and fields.',
  SOURCE_MISSING: 'The required observation was absent.',
  SOURCE_DUPLICATE: 'More than one observation used this source.',
  SOURCE_UNAVAILABLE: 'The observer did not supply usable evidence.',
  SOURCE_UNAUTHORIZED: 'The read lacked authorization.',
  SOURCE_NOT_INDEPENDENT: 'The read was not attested to be independent of the action.',
  SOURCE_UNSCOPED: 'The observer did not establish scope.',
  SOURCE_STALE: 'The observer did not establish freshness.',
  SOURCE_INCOMPLETE: 'The observation was incomplete. An empty result cannot establish absence.',
  UI_NOT_REFRESHED: 'The UI observation was not attested to be refreshed.',
  SOURCE_INVALID: 'The observation or its records were malformed.',
  SOURCE_COUNT_MISMATCH: 'The observed record count differed from the declared count.',
  SOURCE_FIELD_MISSING: 'An observed record lacked a required field.',
  SOURCE_FIELD_MISMATCH: 'An observed field differed from its expected value.',
} as const;

export const reasons = {
  ...sourceReasons,
  INVALID_INPUT: 'The evidence input was invalid.',
  INVALID_JOURNEY: 'The evidence did not declare a valid journey state.',
  JOURNEY_UNTESTED: 'There is no completed journey from which to verify the outcome.',
  INVALID_CONTRACT: 'The required evidence declaration was invalid.',
  DUPLICATE_DECLARATION: 'The contract declared the same source twice.',
  INVALID_OBSERVATIONS: 'The observations did not form a valid evidence set.',
  UNEXPECTED_OBSERVATION: 'An observation did not belong to a declared source.',
  ALL_REQUIRED_EVIDENCE_MATCHED: 'All declared evidence matched in this run.',
} as const;

export type Verdict = typeof verdicts[number];
export type SourceRef = `source-${number}`;
type Collection = { ref: SourceRef; status: typeof statuses[number] };
type Assessment = { ref: SourceRef; role: 'ui' | 'saved'; check: typeof checks[number]; reason: keyof typeof sourceReasons };
export type Report = {
  schemaVersion: 1;
  workflowId: string;
  configuration: typeof configurations[number];
  journey: typeof journeys[number];
  collection: Collection[];
  decision: {
    verdict: Verdict;
    journey: 'EXECUTED' | 'UNTESTED';
    reason: keyof typeof reasons;
    source: SourceRef | null;
    assessments: Assessment[];
  };
  metadata?: { runId: string; recordedAt: string; cliVersion: string; sdkVersion: string; contractRevision?: string; contractBinding?: string };
};

export type Labels = { project: string; workflows: Map<string, Map<string, Map<SourceRef, string>>> };
type JsonRecord = Record<string, unknown>;

function invalid(): never {
  throw new Error('INVALID_REPORT');
}

function object(value: unknown): JsonRecord {
  if (value === null || Array.isArray(value) || typeof value !== 'object') invalid();
  return value as JsonRecord;
}

function shape(value: unknown, required: readonly string[], optional: readonly string[] = []): JsonRecord {
  const fields = object(value);
  if (!required.every((key) => Object.hasOwn(fields, key)) ||
      !Object.keys(fields).every((key) => required.includes(key) || optional.includes(key))) invalid();
  return fields;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) invalid();
  return value as T;
}

function keyOf<T extends object>(value: unknown, allowed: T): keyof T {
  if (typeof value !== 'string' || !Object.hasOwn(allowed, value)) invalid();
  return value as keyof T;
}

function matching(value: unknown, pattern: RegExp): string {
  if (typeof value !== 'string' || !pattern.test(value)) invalid();
  return value;
}

const workflowId = (value: unknown) => matching(value, /^[a-z][a-z0-9-]{0,63}$/u);
const version = (value: unknown) => matching(value, /^\d{1,5}\.\d{1,5}\.\d{1,5}(?:-(?:alpha|beta|rc)\.\d{1,5})?$/u);
const reference = (value: unknown) => matching(value, /^source-[1-9]\d{0,2}$/u) as SourceRef;
const revision = (value: unknown) => matching(value, /^r[1-9]\d{0,5}$/u);
const uuid = (value: unknown) => matching(value, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u);
const label = (value: unknown) => matching(value, /^[\p{L}\p{N}][\p{L}\p{N} &'().-]{0,63}$/u);

function array(value: unknown): unknown[] {
  if (!Array.isArray(value) || value.length > MAX_SOURCES) invalid();
  return value;
}

function readJson(text: string): unknown {
  if (text.length > MAX_REPORT_BYTES) invalid();
  try {
    return JSON.parse(text.replace(/^\uFEFF/u, ''));
  } catch {
    return invalid();
  }
}

function parseMetadata(value: unknown): NonNullable<Report['metadata']> {
  const data = shape(value, ['runId', 'recordedAt', 'cliVersion', 'sdkVersion'], ['contractRevision', 'contractBinding']);
  const runId = uuid(data.runId);
  if (Object.hasOwn(data, 'contractBinding') && !Object.hasOwn(data, 'contractRevision')) invalid();
  const recordedAt = matching(data.recordedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u);
  const date = new Date(recordedAt);
  if (!Number.isFinite(date.valueOf()) || date.toISOString() !== recordedAt) invalid();
  return { runId, recordedAt, cliVersion: version(data.cliVersion), sdkVersion: version(data.sdkVersion),
    ...(Object.hasOwn(data, 'contractRevision') ? { contractRevision: revision(data.contractRevision) } : {}),
    ...(Object.hasOwn(data, 'contractBinding') ? { contractBinding: uuid(data.contractBinding) } : {}) };
}

const collectionReasons: Partial<Record<Collection['status'], readonly Assessment['reason'][]>> = {
  UNAVAILABLE: ['SOURCE_UNAVAILABLE'], UNAUTHORIZED: ['SOURCE_UNAUTHORIZED'],
  MALFORMED: ['SOURCE_INVALID', 'SOURCE_FIELD_MISSING'], INCOMPLETE: ['SOURCE_INCOMPLETE'],
  MISSING: ['SOURCE_MISSING'], ERROR: ['SOURCE_UNAVAILABLE'], TIMED_OUT: ['SOURCE_UNAVAILABLE'],
  CANCELLED: ['SOURCE_UNAVAILABLE'],
};

function validateDecision(decision: Report['decision'], collection: Collection[]) {
  const { assessments, reason, verdict, source } = decision;
  for (const [index, assessment] of assessments.entries()) {
    const mismatch = assessment.reason === 'SOURCE_COUNT_MISMATCH' || assessment.reason === 'SOURCE_FIELD_MISMATCH';
    const expectedCheck = mismatch ? 'MISMATCH' : assessment.reason === 'SOURCE_MATCHED' ? 'MATCH' : 'UNKNOWN';
    const status = collection[index].status;
    if (assessment.check !== expectedCheck || (assessment.reason === 'UI_NOT_REFRESHED' && assessment.role !== 'ui')) invalid();
    if (status === 'COLLECTED') {
      if (assessment.check === 'UNKNOWN' && !['SOURCE_NOT_INDEPENDENT', 'SOURCE_UNSCOPED', 'SOURCE_STALE', 'UI_NOT_REFRESHED'].includes(assessment.reason)) invalid();
    } else if (assessment.check !== 'UNKNOWN' || !collectionReasons[status]?.includes(assessment.reason)) invalid();
  }
  const primary = assessments.find(({ ref }) => ref === source);
  const hasUnknown = assessments.some(({ check }) => check === 'UNKNOWN');
  const hasSavedMismatch = assessments.some(({ check, role }) => check === 'MISMATCH' && role === 'saved');
  if (verdict === 'PASS') {
    if (source !== null || reason !== 'ALL_REQUIRED_EVIDENCE_MATCHED' || assessments.some(({ check }) => check !== 'MATCH')) invalid();
  } else if (verdict === 'FAIL') {
    if (primary?.check !== 'MISMATCH' || primary.reason !== reason || (primary.role === 'ui' && (hasUnknown || hasSavedMismatch))) invalid();
  } else if (hasSavedMismatch || primary?.check !== 'UNKNOWN' || primary.reason !== reason) invalid();
}

export function parseReport(text: string): Report {
  const root = shape(readJson(text), ['schemaVersion', 'workflowId', 'configuration', 'journey', 'collection', 'decision'], ['metadata']);
  if (root.schemaVersion !== 1) invalid();
  const configuration = oneOf(root.configuration, configurations);
  const journey = oneOf(root.journey, journeys);
  const collection = array(root.collection).map((value, index) => {
    const data = shape(value, ['ref', 'status']);
    const ref = reference(data.ref);
    if (ref !== `source-${index + 1}`) invalid();
    return { ref, status: oneOf(data.status, statuses) };
  });
  const raw = shape(root.decision, ['verdict', 'journey', 'reason', 'source', 'assessments']);
  const assessments = array(raw.assessments).map((value, index) => {
    const data = shape(value, ['ref', 'role', 'check', 'reason']);
    const ref = reference(data.ref);
    if (ref !== collection[index]?.ref) invalid();
    return { ref, role: oneOf(data.role, ['ui', 'saved']), check: oneOf(data.check, checks), reason: keyOf(data.reason, sourceReasons) };
  });
  const decision: Report['decision'] = {
    verdict: oneOf(raw.verdict, verdicts), journey: oneOf(raw.journey, ['EXECUTED', 'UNTESTED']),
    reason: keyOf(raw.reason, reasons), source: raw.source === null ? null : reference(raw.source), assessments,
  };
  if (decision.source !== null && !assessments.some(({ ref }) => ref === decision.source)) invalid();
  if (journey === 'COMPLETED') {
    if (configuration !== 'VALID' || decision.journey !== 'EXECUTED' || !assessments.length ||
        assessments.length !== collection.length || collection.some(({ status }) => status === 'NOT_RUN')) invalid();
    validateDecision(decision, collection);
  } else if (decision.journey !== 'UNTESTED' || decision.verdict !== 'INCONCLUSIVE' || decision.reason !== 'JOURNEY_UNTESTED' ||
      assessments.length || collection.some(({ status }) => status !== 'NOT_RUN') ||
      ((configuration === 'VALID') === (journey === 'NOT_RUN'))) invalid();

  return { schemaVersion: 1, workflowId: workflowId(root.workflowId), configuration, journey, collection, decision,
    ...(Object.hasOwn(root, 'metadata') ? { metadata: parseMetadata(root.metadata) } : {}) };
}

export function parseLabels(text: string): Labels {
  const root = shape(readJson(text), ['schemaVersion', 'project', 'workflows']);
  if (root.schemaVersion !== 1) invalid();
  const workflows: Labels['workflows'] = new Map();
  for (const [id, entries] of Object.entries(object(root.workflows))) {
    const contracts = new Map<string, Map<SourceRef, string>>();
    const input = Object.entries(object(entries));
    // Validate legacy mappings but do not bind their labels to an unidentified contract.
    const labelsFor = (values: unknown) => new Map(Object.entries(object(values)).map(([ref, name]) => [reference(ref), label(name)]));
    if (input.every(([key]) => key.startsWith('source-'))) labelsFor(entries);
    else for (const [key, values] of input) contracts.set(key.startsWith('r') ? revision(key) : uuid(key), labelsFor(values));
    workflows.set(workflowId(id), contracts);
  }
  return { project: label(root.project), workflows };
}

export function comparisonIdentity(first: Report, second: Report): 'compatible' | 'different' | 'unknown' {
  if (first.workflowId !== second.workflowId) return 'different';
  const a = first.metadata?.contractRevision;
  const b = second.metadata?.contractRevision;
  if (!a || !b) return 'unknown';
  const firstBinding = first.metadata?.contractBinding;
  const secondBinding = second.metadata?.contractBinding;
  if (firstBinding || secondBinding) {
    if (!firstBinding || !secondBinding) return 'unknown';
    if (firstBinding !== secondBinding) return 'different';
  }
  // For untested runs the API does not emit role assessments, so do not align their rows.
  if (a !== b || first.collection.length !== second.collection.length) return 'different';
  if (!first.decision.assessments.length || !second.decision.assessments.length) return 'unknown';
  return first.decision.assessments.every(({ role }, i) => role === second.decision.assessments[i].role) ? 'compatible' : 'different';
}
