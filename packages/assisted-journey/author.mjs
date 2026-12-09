import { readFile, realpath, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { approve, propose, readApproval, validatePlan, validateSession } from './plan.mjs';
import { discover, workflowFromApproval } from './browser.mjs';

const codes = new Set(['INVALID_SESSION', 'INVALID_PLAN', 'INVALID_STEP', 'PLAN_REVIEW_REQUIRED',
  'NAVIGATION_BLOCKED', 'INVALID_LOCAL_FILE', 'INVALID_FIXTURE', 'AUTHORING_ARGUMENTS_INVALID']);

function filePath(value) {
  const path = value instanceof URL && value.protocol === 'file:' ? fileURLToPath(value) : value;
  if (typeof path !== 'string' || !path || /^[\\/]{2}|^[a-z][a-z0-9+.-]*:\/\//iu.test(path) || /^[\\/]{2}/u.test(resolve(path))) {
    throw new Error('INVALID_LOCAL_FILE');
  }
  return resolve(path);
}

async function readJson(file) {
  const text = await readFile(filePath(file), 'utf8');
  if (text.length > 65_536) throw new Error('INVALID_LOCAL_FILE');
  return JSON.parse(text.replace(/^\uFEFF/u, ''));
}

async function session(file) {
  const path = await realpath(filePath(file));
  filePath(path);
  return { path, scope: validateSession(await readJson(path)) };
}

async function fixtureFor(path, scope) {
  const directory = dirname(path);
  const fixturePath = await realpath(resolve(directory, scope.fixtureModule));
  if (dirname(fixturePath) !== directory) throw new Error('INVALID_FIXTURE');
  const fixture = (await import(pathToFileURL(fixturePath).href)).default;
  if (typeof fixture?.setup !== 'function') throw new Error('INVALID_FIXTURE');
  return fixture;
}

async function save(file, data) {
  const target = filePath(file);
  filePath(await realpath(dirname(target)));
  await writeFile(target, `${JSON.stringify(data, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
}

export async function approvedWorkflow(sessionPath, approvalPath) {
  const { path, scope } = await session(sessionPath);
  const plan = readApproval(await readJson(approvalPath), scope);
  return {
    ...workflowFromApproval(scope, plan, await fixtureFor(path, scope)),
    approvedIdentity: { workflowId: scope.workflowId, contractRevision: scope.contractRevision },
  };
}

export async function runAuthoring([command, input, planFile, approvalFile, ...extra]) {
  try {
    if (!input || !planFile || extra.length || (command === 'approve' ? !approvalFile : approvalFile !== undefined)) {
      throw new Error('AUTHORING_ARGUMENTS_INVALID');
    }
    const { path, scope } = await session(input);
    if (command === 'propose') {
      const fixture = await fixtureFor(path, scope);
      const signal = AbortSignal.timeout(20_000);
      // Synthetic account provisioning is a trusted fixture operation before read-only browser discovery.
      const seed = await fixture.setup('discovery', signal);
      const found = await discover(scope, seed, signal);
      const candidate = await propose(scope, found);
      await save(planFile, candidate);
      process.stdout.write(`${JSON.stringify({ discovered: found, candidate }, null, 2)}\n`);
      return 0;
    }
    const plan = validatePlan(await readJson(planFile), scope, { approved: true });
    process.stdout.write(`${JSON.stringify({ target: scope.url, routes: scope.requests, plan }, null, 2)}\n`);
    const reader = createInterface({ input: process.stdin, output: process.stderr });
    try {
      const confirmation = await reader.question(`Type "approve ${scope.workflowId} ${scope.contractRevision}" to approve these actions and this contract: `);
      await save(approvalFile, approve(plan, scope, confirmation));
    } finally {
      reader.close();
    }
    return 0;
  } catch (error) {
    process.stderr.write(`userx: ${codes.has(error?.message) ? error.message : 'AUTHORING_FAILED'}\n`);
    return 3;
  }
}
