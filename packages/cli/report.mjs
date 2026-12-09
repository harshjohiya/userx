import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

export const cliVersion = '0.1.0-alpha.5';
export const sdkVersion = async () => JSON.parse(await readFile(new URL('../outcome-core/package.json', import.meta.url), 'utf8')).version;

export function workflowReport(workflowId, outcome) {
  return { schemaVersion: 1, workflowId, ...outcome };
}

export function savedReport(report, sdk, contractRevision) {
  return { ...report, metadata: {
    runId: randomUUID(), recordedAt: new Date().toISOString(), cliVersion, sdkVersion: sdk,
    ...(contractRevision === undefined ? {} : { contractRevision }),
  } };
}
