/**
 * Experimental, framework-free evidence classifier. NOT an observer implementation.
 * The caller is responsible for an authorized read of stored state.
 */
export type Verdict = 'PASS' | 'FAIL' | 'INCONCLUSIVE';
export type JourneyStatus = 'EXECUTED' | 'UNTESTED';
export type StoredTask = { id: string; marker: string; title: string; ownerId: string; projectId: string };
export type ExpectedOutcome = { marker: string; title: string; ownerId: string; projectId: string };
export type Evidence = {
  expected: ExpectedOutcome;
  ui: { count: number; matchingTitleCount: number; markers: Array<string | null> } | null;
  read: { status: number | null; tasks: StoredTask[] | null; error?: string };
};
export type Decision = { verdict: Verdict; reason: string; journey: JourneyStatus };

/**
 * No heuristics, inference, hidden retries or silent success.
 * A required unavailable/malformed observation makes the full verdict inconclusive.
 */
export function classifyOutcome(evidence: Evidence): Decision {
  const fail = (reason: string): Decision => ({ verdict: 'FAIL', reason, journey: 'EXECUTED' });
  const inconclusive = (reason: string): Decision => ({ verdict: 'INCONCLUSIVE', reason, journey: 'EXECUTED' });

  if (!evidence || !evidence.expected ||
      !['marker', 'title', 'ownerId', 'projectId'].every(key =>
        typeof evidence.expected[key as keyof ExpectedOutcome] === 'string' &&
        evidence.expected[key as keyof ExpectedOutcome].length > 0)) {
    return inconclusive('INVALID_CONTRACT');
  }

  const { ui, read, expected } = evidence;
  if (!ui || !Number.isInteger(ui.count) || ui.count < 0 ||
      !Number.isInteger(ui.matchingTitleCount) || ui.matchingTitleCount < 0 ||
      !Array.isArray(ui.markers) || ui.markers.length !== ui.count ||
      !ui.markers.every(marker => marker === null || typeof marker === 'string')) {
    return inconclusive('UI_OBSERVATION_INVALID');
  }
  if (!read || read.status !== 200 || !Array.isArray(read.tasks) ||
      read.tasks.some(task => !task || !['id', 'marker', 'title', 'ownerId', 'projectId'].every(key =>
        typeof task[key as keyof StoredTask] === 'string'))) {
    return inconclusive('REQUIRED_READ_UNAVAILABLE_OR_INVALID');
  }

  if (ui.count !== 1 || ui.matchingTitleCount !== 1) return fail('UI_COUNT_OR_TITLE');
  if (ui.markers[0] !== expected.marker) return fail('UI_MARKER');
  if (read.tasks.length !== 1) return fail('STORED_COUNT');
  const task = read.tasks[0];
  if (task.marker !== expected.marker || task.title !== expected.title ||
      task.ownerId !== expected.ownerId || task.projectId !== expected.projectId) {
    return fail('STORED_FIELDS');
  }
  return { verdict: 'PASS', reason: 'ALL_REQUIRED_EVIDENCE_MATCHED', journey: 'EXECUTED' };
}

export function classifyRejectedFixture(status: number): Decision {
  // A rejected setup means no meaningful business journey has been attempted.
  return { verdict: 'INCONCLUSIVE', reason: status === 400 ? 'FIXTURE_REJECTED' : 'FIXTURE_UNEXPECTED_RESPONSE', journey: 'UNTESTED' };
}
