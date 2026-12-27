import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { discoverApplication } from '../packages/assisted-journey/application-map.mjs';
import { goalExplorer, persona, redactAgent } from '../packages/assisted-journey/agent.mjs';

const targets = {
  trace: { url: 'http://localhost:5173/', objective: 'Find the sign in screen for a new user' },
  vikunja: { url: 'http://127.0.0.1:3456/', objective: 'Find the sign in screen for a new user' },
};
const target = process.argv[2];
if (process.argv.length !== 3 || !Object.hasOwn(targets, target)) throw new Error('Choose trace or vikunja.');
const { url, objective } = targets[target];
const timeout = new AbortController();
const interrupt = () => timeout.abort();
process.once('SIGINT', interrupt);
const start = performance.now();
try {
  const result = await discoverApplication({ url, pages: ['/'] }, {
    scripts: false, auth: null, reads: [], requests: 6, pages: 1, depth: 0, seconds: 8,
  }, timeout.signal, goalExplorer(objective, persona({ kind: 'first-time' })));
  if (!result.pages.length) throw new Error('The configured application did not serve an authorized page.');
  const output = { application: target, objective, mode: 'Read-only document exploration', ...redactAgent(result.exploration),
    pages: result.pages.length, requests: result.requests, bytes: result.responses.bytes, durationMs: Math.round(performance.now() - start) };
  const directory = resolve(process.env.USERX_AGENT_EVIDENCE_DIR ?? '.artifacts/first-time-user-agent');
  await mkdir(directory, { recursive: true });
  await writeFile(resolve(directory, target + '-exploration.json'), JSON.stringify(output, null, 2) + '\n');
  process.stdout.write(JSON.stringify(output, null, 2) + '\n');
} finally { process.removeListener('SIGINT', interrupt); }
