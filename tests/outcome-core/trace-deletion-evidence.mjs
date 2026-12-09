// These labels stay in the local test. UserX returns the corresponding source positions.
export const storageSources = ['extraction', 'transcript', 'transcriptVectors',
  'extractionVectors', 'audio', 'hashRegistry'];
const labels = ['meetingList', ...storageSources];

export function traceDeletionEvidence(uiRows, counts, status = 'ok') {
  const expected = labels.map((id, index) => ({ id, role: index === 0 ? 'ui' : 'saved', count: 0 }));
  const attested = { status: 'ok', authorized: true, independentOfAction: true, scoped: true,
    fresh: true, complete: true };
  const observations = [
    { id: 'meetingList', role: 'ui', ...attested, refreshed: true, records: uiRows },
    ...storageSources.map((id) => {
      const count = counts?.[id];
      if (status !== 'ok') return { id, role: 'saved', status };
      if (!Object.hasOwn(counts ?? {}, id) || !Number.isSafeInteger(count) || count < 0) {
        return { id, role: 'saved', status: 'malformed' };
      }
      return { id, role: 'saved', ...attested, records: Array.from({ length: count }, () => ({})) };
    }),
  ];
  return { journey: 'EXECUTED', expected, observations };
}
