import { classifyEvidence } from './evidence.ts';
import type { EvidenceDecision, EvidenceDeclaration, EvidenceObservation, EvidenceReference } from './evidence.js';
import type { Fields } from './index.js';

export type WorkflowObservation = Readonly<{ status: 'unavailable' | 'unauthorized' | 'malformed' }> |
  (Omit<Extract<EvidenceObservation, { status: 'ok' }>, 'id' | 'role'> & Readonly<{ refreshed?: boolean }>);

export type WorkflowObserver<Context> = Readonly<{
  id: string;
  observe: (context: Context, signal: AbortSignal) => WorkflowObservation | PromiseLike<WorkflowObservation>;
}>;

export type WorkflowOptions<Context> = Readonly<{
  expected: readonly EvidenceDeclaration[];
  journey: (signal: AbortSignal) => Context | PromiseLike<Context>;
  observers: readonly WorkflowObserver<Context>[];
  timeouts: Readonly<{ journeyMs: number; observerMs: number }>;
  signal?: AbortSignal;
}>;

export type CollectionStatus = 'COLLECTED' | 'UNAVAILABLE' | 'UNAUTHORIZED' | 'MALFORMED' | 'INCOMPLETE'
  | 'MISSING' | 'ERROR' | 'TIMED_OUT' | 'CANCELLED' | 'NOT_RUN';
export type WorkflowResult = Readonly<{
  configuration: 'VALID' | 'INVALID_CONTRACT' | 'INVALID_EXECUTION' | 'INVALID_OBSERVERS';
  journey: 'COMPLETED' | 'FAILED' | 'TIMED_OUT' | 'CANCELLED' | 'NOT_RUN';
  collection: readonly Readonly<{ ref: EvidenceReference; status: CollectionStatus }>[];
  decision: EvidenceDecision;
}>;

type Attempt<T> = { status: 'COMPLETED'; value: T } | { status: 'ERROR' | 'TIMED_OUT' | 'CANCELLED' };

function bounded<T>(callback: (signal: AbortSignal) => T | PromiseLike<T>, milliseconds: number,
  parent?: AbortSignal): Promise<Attempt<T>> {
  if (parent?.aborted) return Promise.resolve({ status: 'CANCELLED' });
  return new Promise((resolve) => {
    const controller = new AbortController();
    const deadline = performance.now() + milliseconds;
    let settled = false;
    const finish = (attempt: Attempt<T>) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      parent?.removeEventListener('abort', cancel);
      resolve(attempt);
      if (attempt.status === 'TIMED_OUT' || attempt.status === 'CANCELLED') controller.abort();
    };
    const cancel = () => finish({ status: 'CANCELLED' });
    const timer = setTimeout(() => finish({ status: 'TIMED_OUT' }), milliseconds);
    parent?.addEventListener('abort', cancel, { once: true });
    const settle = (attempt: Attempt<T>) => finish(performance.now() >= deadline ? { status: 'TIMED_OUT' } : attempt);
    Promise.resolve().then(async () => {
      if (!settled) settle({ status: 'COMPLETED', value: await callback(controller.signal) });
    }).catch(() => settle({ status: 'ERROR' }));
  });
}

function plainData(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return (prototype === Object.prototype || prototype === null) && Reflect.ownKeys(value).every((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return typeof key === 'string' && descriptor?.enumerable && Object.hasOwn(descriptor, 'value');
  });
}

function snapshotRows(raw: unknown): Fields[] | null {
  if (!Array.isArray(raw) || Object.getPrototypeOf(raw) !== Array.prototype ||
      Reflect.ownKeys(raw).length !== raw.length + 1) return null;
  const rows: Fields[] = [];
  for (let index = 0; index < raw.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(raw, index);
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value') || !plainData(descriptor.value)) return null;
    // The classifier verifies scalars. Copy the own data properties before another observer completes.
    rows.push({ ...descriptor.value } as Fields);
  }
  return rows;
}

function normalized(declaration: EvidenceDeclaration, result: unknown): EvidenceObservation {
  const { id, role } = declaration;
  const malformed = { id, role, status: 'malformed' } as const;
  try {
    if (!plainData(result)) return malformed;
    const value = { ...result };
    if (value.status === 'unavailable' || value.status === 'unauthorized') return { id, role, status: value.status };
    if (value.status !== 'ok') return malformed;
    const { authorized, independentOfAction, scoped, fresh, complete } = value;
    if (typeof authorized !== 'boolean' || typeof independentOfAction !== 'boolean' || typeof scoped !== 'boolean' ||
        typeof fresh !== 'boolean' || typeof complete !== 'boolean') return malformed;
    const records = snapshotRows(value.records);
    if (!records) return malformed;
    const observation = { id, status: 'ok', authorized, independentOfAction, scoped, fresh, complete, records } as const;
    if (role === 'saved') return { ...observation, role };
    return typeof value.refreshed === 'boolean' ? { ...observation, role, refreshed: value.refreshed } : malformed;
  } catch {
    return malformed;
  }
}

function configuredTimeout(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0 && value <= 2_147_483_647;
}

/** Execute one caller-owned journey, then independently collect the declared observations. */
export async function runWorkflow<Context>(options: WorkflowOptions<Context>): Promise<WorkflowResult> {
  let configuration: WorkflowResult['configuration'] = 'INVALID_CONTRACT';
  let expected: readonly EvidenceDeclaration[] = [];
  const observers = new Map<string, WorkflowObserver<Context>['observe']>();
  const untested = (journey: WorkflowResult['journey']): WorkflowResult => ({ configuration, journey,
    collection: expected.map((_, i) => ({ ref: `source-${i + 1}`, status: 'NOT_RUN' })),
    decision: classifyEvidence({ journey: 'UNTESTED' }) });

  let execution: WorkflowOptions<Context>['journey'];
  let journeyMs: number;
  let observerMs: number;
  let signal: AbortSignal | undefined;
  try {
    const declared = options.expected;
    const checked = classifyEvidence({ journey: 'EXECUTED', expected: declared, observations: [] });
    if (!checked.assessments.length) return untested('NOT_RUN');
    expected = declared.map(({ id, role, count, fields }) => ({ id, role, count,
      ...(fields === undefined ? {} : { fields: { ...fields } }) }));
    configuration = 'INVALID_EXECUTION';
    execution = options.journey;
    ({ journeyMs, observerMs } = options.timeouts);
    signal = options.signal;
    if (typeof execution !== 'function' || !configuredTimeout(journeyMs) || !configuredTimeout(observerMs) ||
        (signal !== undefined && !(signal instanceof AbortSignal))) return untested('NOT_RUN');
    configuration = 'INVALID_OBSERVERS';
    const declaredIds = new Set(expected.map(({ id }) => id));
    if (!Array.isArray(options.observers)) return untested('NOT_RUN');
    for (const { id, observe } of options.observers) {
      if (!declaredIds.has(id) || typeof observe !== 'function' || observers.has(id)) return untested('NOT_RUN');
      observers.set(id, observe);
    }
    configuration = 'VALID';
  } catch {
    return untested('NOT_RUN');
  }

  const journey = await bounded(execution, journeyMs, signal);
  if (journey.status !== 'COMPLETED') return untested(journey.status === 'ERROR' ? 'FAILED' : journey.status);
  const results = await Promise.all(expected.map(async (source) => {
    const observe = observers.get(source.id);
    if (!observe) return { status: 'MISSING' as const };
    const attempt = await bounded(async (observerSignal) =>
      normalized(source, await observe(journey.value, observerSignal)), observerMs, signal);
    if (attempt.status === 'COMPLETED') return { status: 'COLLECTED' as const, observation: attempt.value };
    return { status: attempt.status, observation: { id: source.id, role: source.role, status: 'unavailable' } as const };
  }));
  const decision = classifyEvidence({ journey: 'EXECUTED', expected,
    observations: results.flatMap((item) => item.observation ? [item.observation] : []) });
  const collection = results.map(({ status }, i): { ref: EvidenceReference; status: CollectionStatus } => {
    const reason = decision.assessments[i]?.reason;
    let collectionStatus: CollectionStatus = status;
    if (status === 'COLLECTED') {
      if (reason === 'SOURCE_UNAVAILABLE') collectionStatus = 'UNAVAILABLE';
      if (reason === 'SOURCE_UNAUTHORIZED') collectionStatus = 'UNAUTHORIZED';
      if (reason === 'SOURCE_INVALID' || reason === 'SOURCE_FIELD_MISSING') collectionStatus = 'MALFORMED';
      if (reason === 'SOURCE_INCOMPLETE') collectionStatus = 'INCOMPLETE';
    }
    return { ref: `source-${i + 1}`, status: collectionStatus };
  });
  return { configuration, journey: 'COMPLETED', collection, decision };
}
