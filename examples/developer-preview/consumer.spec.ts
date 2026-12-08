import { expect, test, type APIResponse, type Response, type TestInfo } from '@playwright/test';
import { classifyOutcome, type OutcomeInput, type SavedObservation } from './vendor/userx.ts';
import { startFixture, type FixtureControl } from './fixture.ts';

type Control = FixtureControl | 'missing observer' | 'untested journey'
  | 'unauthorized read' | 'reused action response';

const controls = [
  ['correct', 'PASS', 'ALL_REQUIRED_EVIDENCE_MATCHED'],
  ['missing saved record', 'FAIL', 'READ_COUNT_MISMATCH'],
  ['duplicate saved records', 'FAIL', 'READ_COUNT_MISMATCH'],
  ['wrong saved title', 'FAIL', 'READ_FIELD_MISMATCH'],
  ['wrong UI title', 'FAIL', 'UI_FIELD_MISMATCH'],
  ['missing UI row', 'FAIL', 'UI_COUNT_MISMATCH'],
  ['missing observer', 'INCONCLUSIVE', 'READ_UNAVAILABLE'],
  ['unavailable observer', 'INCONCLUSIVE', 'READ_UNAVAILABLE'],
  ['malformed evidence', 'INCONCLUSIVE', 'READ_INVALID'],
  ['untested journey', 'INCONCLUSIVE', 'JOURNEY_UNTESTED'],
  ['wrong project', 'FAIL', 'READ_FIELD_MISMATCH'],
  ['wrong owner', 'FAIL', 'READ_FIELD_MISMATCH'],
  ['cross-project contamination', 'FAIL', 'READ_COUNT_MISMATCH'],
  ['wrong marker', 'FAIL', 'READ_FIELD_MISMATCH'],
  ['stale read', 'INCONCLUSIVE', 'READ_UNAVAILABLE'],
  ['unauthorized read', 'INCONCLUSIVE', 'READ_UNAUTHORIZED'],
  ['reused action response', 'INCONCLUSIVE', 'READ_UNTRUSTED'],
] as const;

function fixtureControl(control: Control): FixtureControl {
  switch (control) {
    case 'missing observer': case 'untested journey':
    case 'unauthorized read': case 'reused action response':
      return 'correct';
    default:
      return control;
  }
}

// Application adapter. The caller fixes the observer URL and always makes a separate GET.
// Reject other response provenance before reading any body, including the browser's POST response.
async function savedObservation(
  response: APIResponse | Response, observerUrl: string, before: number,
): Promise<SavedObservation> {
  const absent = { authorized: false, independentOfAction: true, records: null };
  if ('request' in response || response.url() !== observerUrl) {
    return { status: 'ok', ...absent, independentOfAction: false };
  }
  const status = response.status();
  if (status === 403) return { status: 'unauthorized', ...absent };
  if (status === 503) return { status: 'unavailable', ...absent };
  if (status !== 200) throw new Error('Unexpected synthetic observer status ' + status);

  const payload: unknown = await response.json();
  if (!payload || typeof payload !== 'object' ||
      !('revision' in payload) || typeof payload.revision !== 'number' ||
      !Number.isSafeInteger(payload.revision) || !('rows' in payload) || !Array.isArray(payload.rows)) {
    return { status: 'malformed', ...absent };
  }
  if (payload.revision <= before) return { status: 'unavailable', ...absent };
  // Feed all returned target rows into the classifier. Filtering out bad fields or
  // extra rows here would turn valid contradictions into false passes.
  return { status: 'ok', authorized: true, independentOfAction: true, records: payload.rows };
}

async function attachDecision(input: OutcomeInput, sentinels: string[], info: TestInfo) {
  const decision = classifyOutcome(input);
  const body = JSON.stringify(decision);
  expect(sentinels.some(value => body.includes(value)), 'decision contains a synthetic input sentinel').toBe(false);
  await info.attach('userx-decision', { body, contentType: 'application/json' });
  return decision;
}

for (const [control, verdict, reason] of controls) {
  test(control, async ({ page, request }, info) => {
    const fixture = await startFixture(fixtureControl(control));
    try {
      const { marker, title } = fixture.task;
      const expected = { count: 1, savedFields: fixture.task, uiFields: { marker, title } };
      if (control === 'untested journey') {
        const decision = await attachDecision(
          { journey: 'UNTESTED', expected, ui: null, saved: null }, fixture.sentinels, info,
        );
        expect(decision).toMatchObject({ verdict, reason, journey: 'UNTESTED' });
        return;
      }

      await page.goto(fixture.url);
      const [action] = await Promise.all([
        page.waitForResponse(response => response.url() === fixture.url + '/create' &&
          response.request().method() === 'POST'),
        page.getByRole('button', { name: 'Create task' }).click(),
      ]);
      expect(action.status()).toBe(201);
      await page.reload();
      const list = page.getByRole('list');
      await expect(list).toBeAttached();
      const records = await list.getByRole('listitem').evaluateAll(items =>
        items.map(item => ({ marker: item.getAttribute('data-marker'), title: item.textContent })));

      let saved: SavedObservation | null = null;
      if (control !== 'missing observer') {
        const response = control === 'reused action response' ? action :
          await request.get(fixture.observerUrl, {
            headers: control === 'unauthorized read' ? {} : { authorization: 'Bearer ' + fixture.key },
            maxRedirects: 0,
          });
        saved = await savedObservation(response, fixture.observerUrl, fixture.initialRevision);
      }
      const decision = await attachDecision(
        { journey: 'EXECUTED', expected, ui: { refreshed: true, records }, saved }, fixture.sentinels, info,
      );
      expect(decision).toMatchObject({ verdict, reason, journey: 'EXECUTED' });
    } finally {
      await fixture.close();
    }
  });
}

test('unexpected observer error stays an execution error', async ({ request }, info) => {
  const fixture = await startFixture('unexpected response');
  try {
    const response = await request.get(fixture.observerUrl, {
      headers: { authorization: 'Bearer ' + fixture.key }, maxRedirects: 0,
    });
    await expect(savedObservation(response, fixture.observerUrl, fixture.initialRevision))
      .rejects.toThrow('Unexpected synthetic observer status 500');
    expect(info.attachments).toHaveLength(0);
  } finally {
    await fixture.close();
  }
});
