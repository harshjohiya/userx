import { createServer, type RequestListener } from 'node:http';
import { expect, test } from '@playwright/test';
import { classifyOutcome } from '../../packages/outcome-core/src/index.ts';
import { observeTasks } from './observer.ts';

const scope = { runId: 'synthetic-run', observerKey: 'synthetic-key' };
const row = { id: '1', marker: scope.runId, title: 'Task', ownerId: 'u1', projectId: 'p1' };

async function withObserver(handler: RequestListener, run: (url: string) => Promise<void>) {
  const server = createServer(handler);
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  try {
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing observer test port');
    await run('http://127.0.0.1:' + address.port);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close(error => error ? reject(error) : resolve()));
  }
}

const cases = [
  { name: '401', code: 401, body: '', status: 'unauthorized', reason: 'READ_UNAUTHORIZED' },
  { name: '403', code: 403, body: '', status: 'unauthorized', reason: 'READ_UNAUTHORIZED' },
  { name: '503', code: 503, body: '', status: 'unavailable', reason: 'READ_UNAVAILABLE' },
  { name: 'non-JSON', code: 200, body: '<html>', status: 'malformed', reason: 'READ_INVALID' },
  { name: 'invalid envelope', code: 200, body: '{}', status: 'malformed', reason: 'READ_INVALID' },
  { name: 'non-record row', code: 200, body: '{"tasks":[null]}', status: 'malformed', reason: 'READ_INVALID' },
  { name: 'missing required field', code: 200, body: JSON.stringify({ tasks: [{ ...row, title: undefined }] }),
    status: 'malformed', reason: 'READ_INVALID' },
  { name: 'invalid required field', code: 200, body: JSON.stringify({ tasks: [{ ...row, ownerId: 12 }] }),
    status: 'malformed', reason: 'READ_INVALID' },
];

for (const scenario of cases) {
  test('observer handles ' + scenario.name, async () => {
    await withObserver((_req, res) => res.writeHead(scenario.code).end(scenario.body), async url => {
      const saved = await observeTasks(url, scope);
      expect(saved).toEqual({ status: scenario.status, authorized: false, independentOfAction: true, records: null });
      expect(classifyOutcome({
        journey: 'EXECUTED', expected: { count: 1, savedFields: { marker: scope.runId } },
        ui: { refreshed: true, records: [{}] }, saved,
      })).toMatchObject({ verdict: 'INCONCLUSIVE', reason: scenario.reason });
    });
  });
}

test('observer handles a dropped connection', async () => {
  await withObserver(req => req.socket.destroy(), async url => {
    expect(await observeTasks(url, scope)).toMatchObject({ status: 'unavailable', records: null });
  });
});

test('observer times out while waiting for the response body', async () => {
  await withObserver((_req, res) => res.writeHead(200).write('{"tasks":'), async url => {
    expect(await observeTasks(url, scope, 200)).toMatchObject({ status: 'unavailable', records: null });
  });
});

test('observer propagates unexpected programming errors', async () => {
  await expect(observeTasks('invalid-url', scope)).rejects.toThrow(TypeError);
  await expect(observeTasks('http://127.0.0.1', { ...scope, observerKey: 'invalid\nheader' }))
    .rejects.toThrow(TypeError);
});
