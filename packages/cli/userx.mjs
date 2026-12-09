#!/usr/bin/env node
import { randomUUID } from 'node:crypto';
import { open, readFile, realpath, stat } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runWorkflow } from '../outcome-core/src/workflow.ts';

const version = '0.1.0-alpha.4';
const help = `UserX local workflow runner

  userx --help
  userx --version
  userx [--config <file>] list
  userx [--config <file>] run <workflow-id> [--report <new-file>]
  userx propose <session.json> <candidate.json>
  userx approve <session.json> <reviewed.json> <approval.json>

Default registry: userx.config.json in the working directory.
Runs print a redacted JSON report. Exit codes: 0 PASS, 1 FAIL, 2 INCONCLUSIVE, 3 configuration error.
`;
const validId = (value) => typeof value === 'string' && /^[a-z][a-z0-9-]{0,63}$/u.test(value);
const print = (data) => process.stdout.write(`${JSON.stringify(data, null, 2)}\n`);

class ConfigurationError extends Error {}

function fail(code) {
  throw new ConfigurationError(code);
}

function inside(root, file) {
  const path = relative(root, file);
  return path !== '' && !isAbsolute(path) && !/^\.\.(?:[\\/]|$)/u.test(path);
}

async function registry(file) {
  if (/^[\\/]{2}|^[a-z][a-z0-9+.-]*:\/\//iu.test(file) || /^[\\/]{2}/u.test(resolve(file))) fail('REGISTRY_INVALID');
  let path;
  let data;
  try {
    path = await realpath(file);
  } catch {
    fail('REGISTRY_UNREADABLE');
  }
  if (process.platform === 'win32' && path.startsWith('\\\\')) fail('REGISTRY_INVALID');
  try {
    data = JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/u, ''));
  } catch {
    fail('REGISTRY_UNREADABLE');
  }
  if (data?.schemaVersion !== 1 || !Array.isArray(data.workflows)) fail('REGISTRY_INVALID');
  const root = dirname(path);
  const workflows = new Map();
  for (const entry of data.workflows) {
    const specifier = entry?.module;
    if (!validId(entry?.id) || workflows.has(entry.id) || typeof specifier !== 'string' ||
        !specifier.startsWith('./') || specifier.includes('\\') || !/\.(?:mjs|mts|js)$/u.test(specifier)) {
      fail('REGISTRY_INVALID');
    }
    const candidate = resolve(root, specifier);
    if (!inside(root, candidate)) fail('MODULE_OUTSIDE_REGISTRY');
    if (Object.hasOwn(entry, 'contractRevision') &&
        (typeof entry.contractRevision !== 'string' || !/^r[1-9]\d{0,5}$/u.test(entry.contractRevision))) fail('REGISTRY_INVALID');
    workflows.set(entry.id, { candidate, contractRevision: entry.contractRevision });
  }
  return { root, workflows };
}

async function loadWorkflow(root, candidate) {
  let path;
  try {
    path = await realpath(candidate);
    if (!(await stat(path)).isFile()) fail('MODULE_UNREADABLE');
  } catch {
    fail('MODULE_UNREADABLE');
  }
  if (!inside(root, path)) fail('MODULE_OUTSIDE_REGISTRY');
  try {
    return (await import(pathToFileURL(path).href)).default;
  } catch {
    fail('MODULE_UNREADABLE');
  }
}

async function run(args) {
  if (args.length === 1 && args[0] === '--help') {
    process.stdout.write(help);
    return 0;
  }
  if (args.length === 1 && args[0] === '--version') {
    process.stdout.write(`${version}\n`);
    return 0;
  }
  if (args[0] === 'propose' || args[0] === 'approve') {
    const { runAuthoring } = await import('../assisted-journey/author.mjs');
    return runAuthoring(args);
  }
  let config = 'userx.config.json';
  if (args[0] === '--config') {
    if (!args[1] || args[1].startsWith('-')) fail('ARGUMENTS_INVALID');
    config = args[1];
    args = args.slice(2);
  }
  const [command, workflowId, reportFlag, reportPath] = args;
  const saveReport = args.length === 4 && reportFlag === '--report' && reportPath && !reportPath.startsWith('-');
  if (!(command === 'list' && args.length === 1) &&
      !(command === 'run' && validId(workflowId) && (args.length === 2 || saveReport))) fail('ARGUMENTS_INVALID');

  const { root, workflows } = await registry(config);
  if (command === 'list') {
    print({ schemaVersion: 1, workflows: [...workflows.keys()] });
    return 0;
  }
  if (!workflows.has(workflowId)) fail('WORKFLOW_UNKNOWN');

  const controller = new AbortController();
  const cancel = () => controller.abort();
  let report;
  let sdkVersion;
  process.on('SIGINT', cancel);
  process.on('SIGTERM', cancel);
  try {
    const { candidate, contractRevision } = workflows.get(workflowId);
    const options = await loadWorkflow(root, candidate);
    if (!options || !Array.isArray(options.expected) || !Array.isArray(options.observers)) fail('WORKFLOW_INVALID');
    if (options.approvedIdentity !== undefined &&
        (options.approvedIdentity?.workflowId !== workflowId || options.approvedIdentity?.contractRevision !== contractRevision)) {
      fail('APPROVAL_IDENTITY_MISMATCH');
    }
    // A CLI registration must cover every required source before its mutation starts.
    // runWorkflow validates the contract, deadlines, callbacks and extra or duplicate registrations.
    const registered = new Set(options.observers.map((observer) => observer?.id));
    if (options.expected.some((source) => !registered.has(source?.id))) fail('OBSERVER_MISSING');
    if (saveReport) {
      if (/^[\\/]{2}|^[a-z][a-z0-9+.-]*:\/\//iu.test(reportPath) || /^[\\/]{2}/u.test(resolve(reportPath))) {
        fail('REPORT_UNWRITABLE');
      }
      try {
        const sdk = await readFile(new URL('../outcome-core/package.json', import.meta.url), 'utf8');
        sdkVersion = JSON.parse(sdk).version;
        const dir = await realpath(dirname(resolve(reportPath)));
        if (process.platform === 'win32' && dir.startsWith('\\\\')) fail('REPORT_UNWRITABLE');
        report = await open(reportPath, 'wx');
      } catch {
        fail('REPORT_UNWRITABLE');
      }
    }
    const outcome = await runWorkflow({ ...options, signal: controller.signal });
    const stdoutReport = { schemaVersion: 1, workflowId, ...outcome };
    print(stdoutReport);
    if (report) {
      try {
        await report.writeFile(`${JSON.stringify({ ...stdoutReport, metadata: {
          runId: randomUUID(), recordedAt: new Date().toISOString(), cliVersion: version, sdkVersion,
          ...(contractRevision === undefined ? {} : { contractRevision }),
        } }, null, 2)}\n`, 'utf8');
        await report.close();
        report = undefined;
      } catch {
        // Stdout still carries the outcome if the local destination fails after the action.
        process.stderr.write('userx: REPORT_WRITE_FAILED\n');
      }
    }
    return outcome.configuration === 'VALID' ? { PASS: 0, FAIL: 1, INCONCLUSIVE: 2 }[outcome.decision.verdict] : 3;
  } finally {
    await report?.close().catch(() => {});
    process.removeListener('SIGINT', cancel);
    process.removeListener('SIGTERM', cancel);
  }
}

try {
  process.exitCode = await run(process.argv.slice(2));
} catch (error) {
  process.stderr.write(`userx: ${error instanceof ConfigurationError ? error.message : 'WORKFLOW_INVALID'}\n`);
  process.exitCode = 3;
}
