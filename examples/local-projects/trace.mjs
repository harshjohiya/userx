import { readFile } from 'node:fs/promises';
import fixture from '../assisted-trace/fixture.mjs';

const scope = JSON.parse(await readFile(new URL('../assisted-trace/session.json', import.meta.url), 'utf8'));
const { expected } = JSON.parse(await readFile(new URL('../assisted-trace/evidence/reviewed.json', import.meta.url), 'utf8'));

export function traceProject({ unavailable = false } = {}) {
  return {
    id: 'trace', name: 'Trace (Synthetic)', integrationRevision: 'r1', scope, defaults: expected, templateLabel: 'Use Trace evidence template',
    fixtureNote: 'The trusted fixture provisions a fresh synthetic Trace account before discovery and each run.',
    observers: [
      { id: 'meeting-list', role: 'ui', label: 'Refreshed meeting list', fields: ['title'] },
      { id: 'saved-meeting', role: 'saved', label: 'Saved meeting and artifacts', fields: ['title', 'extraction', 'transcript', 'ownership', 'summary'] },
    ],
    fixture: { ...fixture,
      async setup(phase, signal) {
        const seed = await fixture.setup(phase, signal);
        return { ...seed, readyHeading: undefined, readyHeadings: { '/dashboard': 'Upload a meeting recording', '/meetings': 'Meetings' } };
      },
      saved: unavailable ? { 'saved-meeting': async () => ({ status: 'unavailable' }) } : fixture.saved,
    },
  };
}
