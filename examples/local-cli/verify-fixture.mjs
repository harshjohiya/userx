// In-memory smoke fixture for the command and report. Application workflows supply real reads.
const fixture = new Map();

export default {
  expected: [{ id: 'fixture-state', role: 'saved', count: 1, fields: { title: 'Synthetic task' } }],
  timeouts: { journeyMs: 1000, observerMs: 1000 },
  journey: () => { fixture.set('synthetic', { title: 'Synthetic task' }); },
  observers: [{ id: 'fixture-state', observe: () => ({
    status: 'ok', records: [...fixture.values()], authorized: true, independentOfAction: true,
    scoped: true, fresh: true, complete: true,
  }) }],
};
