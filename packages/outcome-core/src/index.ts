/**
 * UserX experimental outcome core.
 *
 * No browser, network, fixture or authentication work happens here. Callers
 * pre-scope records to the target entity and attest to the independent,
 * authorized read. Verdicts express only the quality of supplied evidence.
 */
export type Scalar = string | number | boolean | null;
export type Fields = Readonly<Record<string, Scalar>>;

export type ExpectedOutcome = Readonly<{
  /** Number of target records after the action (normally exactly one). */
  count: number;
  /** Every saved record must contain and match all these declared fields. */
  savedFields: Fields;
  /** Optional visible-field requirements; when absent, only UI count is checked. */
  uiFields?: Fields;
}>;

export type UiObservation = Readonly<{
  /** The caller actually waited for a post-refresh UI observation. */
  refreshed: boolean;
  /** Only records corresponding to the declared target, already scoped by caller. */
  records: unknown;
}>;

export type SavedObservation = Readonly<{
  status: 'ok' | 'unavailable' | 'unauthorized' | 'malformed';
  /** An independently authenticated, authorized read, NOT the action response. */
  authorized: boolean;
  independentOfAction: boolean;
  /** Records already scoped to the target marker/tenant/project. */
  records: unknown;
}>;

export type OutcomeInput = Readonly<{
  journey: 'EXECUTED' | 'UNTESTED';
  expected: ExpectedOutcome;
  ui: UiObservation | null;
  saved: SavedObservation | null;
}>;

export type Verdict = 'PASS' | 'FAIL' | 'INCONCLUSIVE';
export type Journey = 'EXECUTED' | 'UNTESTED';
export type Reason =
  | 'JOURNEY_UNTESTED' | 'INVALID_JOURNEY' | 'INVALID_CONTRACT'
  | 'READ_UNAVAILABLE' | 'READ_UNAUTHORIZED' | 'READ_UNTRUSTED' | 'READ_INVALID'
  | 'READ_COUNT_MISMATCH' | 'READ_FIELD_MISSING' | 'READ_FIELD_MISMATCH'
  | 'UI_INVALID' | 'UI_COUNT_MISMATCH' | 'UI_FIELD_MISSING' | 'UI_FIELD_MISMATCH'
  | 'ALL_REQUIRED_EVIDENCE_MATCHED';
export type Source = 'journey' | 'contract' | 'saved' | 'ui' | 'both';
export type Check = 'MATCH' | 'MISMATCH' | 'UNKNOWN';

export type OutcomeDecision = Readonly<{
  verdict: Verdict;
  journey: Journey;
  reason: Reason;
  source: Source;
  /** Redacted: no record contents, user fields, tokens, titles or IDs. */
  checks: Readonly<{ ui: Check; saved: Check }>;
}>;

type Assessment = { check: Check; reason: Reason | null };

const unknownChecks: Readonly<{ ui: Check; saved: Check }> = {
  ui: 'UNKNOWN', saved: 'UNKNOWN',
};

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function ownValue(value: object, key: PropertyKey): unknown {
  return Object.getOwnPropertyDescriptor(value, key)?.value;
}

function scalar(value: unknown): value is Scalar {
  return value === null || typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value));
}

function fields(value: unknown): value is Fields {
  if (!object(value)) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return (prototype === null || prototype === Object.prototype) &&
    Reflect.ownKeys(value).every(key => typeof key === 'string' &&
      key.length > 0 && Object.prototype.propertyIsEnumerable.call(value, key) &&
      scalar(ownValue(value, key)));
}

function readContract(value: unknown): ExpectedOutcome | null {
  if (!object(value)) return null;
  const count = ownValue(value, 'count');
  const savedFields = ownValue(value, 'savedFields');
  const uiDescriptor = Object.getOwnPropertyDescriptor(value, 'uiFields');
  if ('uiFields' in value && (!uiDescriptor || !Object.hasOwn(uiDescriptor, 'value'))) return null;
  const uiFields: unknown = uiDescriptor?.value;
  if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0 ||
      !fields(savedFields) || (uiFields !== undefined && !fields(uiFields))) {
    return null;
  }
  // A positive claim must bind at least one field; count alone is too weak.
  if (count > 0 && Object.keys(savedFields).length === 0) return null;
  return { count, savedFields, uiFields };
}

function inspectRows(
  raw: unknown, count: number, requiredFields: Fields,
  invalid: Reason, wrongCount: Reason, missing: Reason, wrongField: Reason,
): Assessment {
  if (!Array.isArray(raw)) return { check: 'UNKNOWN', reason: invalid };
  const keys = Object.keys(requiredFields);
  let fieldMissing = false;
  let fieldMismatch = false;
  for (let index = 0; index < raw.length; index++) {
    const record = ownValue(raw, index);
    if (!object(record)) return { check: 'UNKNOWN', reason: invalid };
    for (const key of keys) {
      if (!Object.hasOwn(record, key)) {
        fieldMissing = true;
        continue;
      }
      const observed = ownValue(record, key);
      if (!scalar(observed)) {
        return { check: 'UNKNOWN', reason: invalid };
      }
      if (observed !== requiredFields[key]) fieldMismatch = true;
    }
  }
  if (fieldMissing) return { check: 'UNKNOWN', reason: missing };
  if (raw.length !== count) return { check: 'MISMATCH', reason: wrongCount };
  if (fieldMismatch) return { check: 'MISMATCH', reason: wrongField };
  return { check: 'MATCH', reason: null };
}

function inspectRead(raw: unknown, expected: ExpectedOutcome): Assessment {
  if (!object(raw)) return { check: 'UNKNOWN', reason: 'READ_UNAVAILABLE' };
  const status = ownValue(raw, 'status');
  if (status === 'unauthorized') {
    return { check: 'UNKNOWN', reason: 'READ_UNAUTHORIZED' };
  }
  if (status === 'unavailable') {
    return { check: 'UNKNOWN', reason: 'READ_UNAVAILABLE' };
  }
  if (status !== 'ok') return { check: 'UNKNOWN', reason: 'READ_INVALID' };
  if (ownValue(raw, 'authorized') !== true || ownValue(raw, 'independentOfAction') !== true) {
    return { check: 'UNKNOWN', reason: 'READ_UNTRUSTED' };
  }
  return inspectRows(ownValue(raw, 'records'), expected.count, expected.savedFields,
    'READ_INVALID', 'READ_COUNT_MISMATCH', 'READ_FIELD_MISSING',
    'READ_FIELD_MISMATCH');
}

function inspectUi(raw: unknown, expected: ExpectedOutcome): Assessment {
  if (!object(raw) || ownValue(raw, 'refreshed') !== true) {
    return { check: 'UNKNOWN', reason: 'UI_INVALID' };
  }
  return inspectRows(ownValue(raw, 'records'), expected.count, expected.uiFields ?? {},
    'UI_INVALID', 'UI_COUNT_MISMATCH', 'UI_FIELD_MISSING', 'UI_FIELD_MISMATCH');
}

function result(
  verdict: Verdict, journey: Journey, reason: Reason, source: Source,
  checks: Readonly<{ ui: Check; saved: Check }>,
): OutcomeDecision {
  // Deliberately never retain or echo caller-supplied observations or fields.
  return { verdict, journey, reason, source, checks: { ...checks } };
}

/**
 * Fail closed. An unknown required read prevents PASS, while a valid
 * contradictory saved read can prove FAIL even if the UI probe is invalid.
 *
 * This function cannot verify that the caller's observer was actually
 * authorized or independent; its flags are a caller-attested trust boundary.
 */
export function classifyOutcome(input: unknown): OutcomeDecision {
  const journey = object(input) ? ownValue(input, 'journey') : undefined;
  if (!object(input) || (journey !== 'EXECUTED' && journey !== 'UNTESTED')) {
    return result('INCONCLUSIVE', 'UNTESTED', 'INVALID_JOURNEY', 'journey', unknownChecks);
  }
  if (journey === 'UNTESTED') {
    return result('INCONCLUSIVE', 'UNTESTED', 'JOURNEY_UNTESTED', 'journey', unknownChecks);
  }
  const expected = readContract(ownValue(input, 'expected'));
  if (!expected) {
    return result('INCONCLUSIVE', 'EXECUTED', 'INVALID_CONTRACT', 'contract', unknownChecks);
  }

  const ui = inspectUi(ownValue(input, 'ui'), expected);
  const saved = inspectRead(ownValue(input, 'saved'), expected);
  const checks = { ui: ui.check, saved: saved.check } as const;

  // Required saved-state evidence is the basis of the full outcome claim.
  if (saved.check === 'UNKNOWN') {
    return result('INCONCLUSIVE', 'EXECUTED', saved.reason!, 'saved', checks);
  }
  if (saved.check === 'MISMATCH') {
    return result('FAIL', 'EXECUTED', saved.reason!, 'saved', checks);
  }
  if (ui.check === 'UNKNOWN') {
    return result('INCONCLUSIVE', 'EXECUTED', ui.reason!, 'ui', checks);
  }
  if (ui.check === 'MISMATCH') {
    return result('FAIL', 'EXECUTED', ui.reason!, 'ui', checks);
  }
  return result('PASS', 'EXECUTED', 'ALL_REQUIRED_EVIDENCE_MATCHED', 'both', checks);
}
