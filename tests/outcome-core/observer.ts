import type { SavedObservation } from '../../packages/outcome-core/src/index.ts';

const requiredFields = ['id', 'marker', 'title', 'ownerId', 'projectId'] as const;
export type RecordRow = Record<typeof requiredFields[number], string>;
type Scope = { runId: string; observerKey: string };
type Observation =
  | { status: 'ok'; authorized: true; independentOfAction: true; records: RecordRow[] }
  | { status: Exclude<SavedObservation['status'], 'ok'>; authorized: false;
      independentOfAction: true; records: null };

const connectionErrors = new Set([
  'ECONNREFUSED', 'ECONNRESET', 'EPIPE', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN',
  'ENETUNREACH', 'EHOSTUNREACH', 'UND_ERR_SOCKET', 'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT',
]);

function networkFailure(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'TimeoutError') return true;
  if (error instanceof AggregateError) {
    return error.errors.length > 0 && error.errors.every(networkFailure);
  }
  if (!(error instanceof Error)) return false;
  if ('code' in error && typeof error.code === 'string' && connectionErrors.has(error.code)) {
    return true;
  }
  return error instanceof TypeError && networkFailure(error.cause);
}

function failed(status: Exclude<SavedObservation['status'], 'ok'>): Observation {
  return { status, authorized: false, independentOfAction: true, records: null };
}

function taskRow(value: unknown): value is RecordRow {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return requiredFields.every(field =>
    Object.hasOwn(value, field) && typeof (value as Record<string, unknown>)[field] === 'string');
}

export async function observeTasks(baseURL: string, scope: Scope, timeoutMs = 5_000): Promise<Observation> {
  const url = new URL('/__observer/tasks', baseURL);
  url.search = new URLSearchParams({ runId: scope.runId, marker: scope.runId }).toString();
  const signal = AbortSignal.timeout(timeoutMs);
  let body: string;
  try {
    const response = await fetch(url, {
      headers: { 'x-observer-key': scope.observerKey },
      redirect: 'manual',
      signal,
    });
    if (response.status !== 200) {
      await response.body?.cancel();
      return failed(response.status === 401 || response.status === 403 ? 'unauthorized' : 'unavailable');
    }
    body = await response.text();
  } catch (error) {
    if (networkFailure(error)) return failed('unavailable');
    throw error;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch (error) {
    if (error instanceof SyntaxError) return failed('malformed');
    throw error;
  }
  if (!parsed || typeof parsed !== 'object' || !('tasks' in parsed) ||
      !Array.isArray(parsed.tasks) || !parsed.tasks.every(taskRow)) return failed('malformed');
  return { status: 'ok', authorized: true, independentOfAction: true, records: parsed.tasks };
}
