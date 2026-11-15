import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { checkReport } from './check-playwright-baseline.mjs';

const reportPath = 'test-results/baseline.json';
assert.ok(existsSync(reportPath), `Missing generated report: run npm run validate:baseline before npm run test:checker`);
const original = JSON.parse(readFileSync(reportPath, 'utf8'));
const copy = () => structuredClone(original);
const spec = (report, title) => report.suites[0].specs.find(item => item.title === title);
const reject = report => assert.equal(checkReport(report).ok, false);

test('accepts the actual six-case report', () => assert.equal(checkReport(original).ok, true));

test('rejects a missing case', () => {
  const report = copy();
  report.suites[0].specs.pop();
  reject(report);
});

test('rejects an unexpected case', () => {
  const report = copy();
  report.suites[0].specs.push({ ...structuredClone(report.suites[0].specs[0]), title: 'unexpected case' });
  reject(report);
});

test('rejects an environment error presented as business failure', () => {
  const report = copy();
  spec(report, 'missing task after refresh').tests[0].results[0].errors[0].message = 'browserType.launch: Executable does not exist';
  reject(report);
});

test('rejects a missing observation attachment', () => {
  const report = copy();
  const result = spec(report, 'duplicate saved tasks').tests[0].results[0];
  result.attachments = result.attachments.filter(item => item.name !== 'outcome-observation');
  reject(report);
});

test('rejects a known-bad case marked passed', () => {
  const report = copy();
  const caseTest = spec(report, 'duplicate saved tasks').tests[0];
  caseTest.status = 'expected';
  caseTest.results[0].status = 'passed';
  caseTest.results[0].errors = [];
  reject(report);
});

test('rejects changed saved data', () => {
  const report = copy();
  const item = spec(report, 'wrong owner and project').tests[0].results[0].attachments.find(attachment => attachment.name === 'outcome-observation');
  const observation = JSON.parse(Buffer.from(item.body, 'base64').toString('utf8'));
  observation.actual.tasks[0].ownerId = observation.expected.ownerId;
  item.body = Buffer.from(JSON.stringify(observation)).toString('base64');
  reject(report);
});

test('rejects a wrong refreshed UI marker', () => {
  const report = copy();
  const item = spec(report, 'duplicate saved tasks').tests[0].results[0].attachments.find(attachment => attachment.name === 'outcome-observation');
  const observation = JSON.parse(Buffer.from(item.body, 'base64').toString('utf8'));
  observation.actual.uiMarkers = ['different-marker'];
  item.body = Buffer.from(JSON.stringify(observation)).toString('base64');
  reject(report);
});

test('rejects a secret in an observation attachment', () => {
  const report = copy();
  const item = spec(report, 'correct task persistence').tests[0].results[0].attachments.find(attachment => attachment.name === 'outcome-observation');
  const observation = JSON.parse(Buffer.from(item.body, 'base64').toString('utf8'));
  observation.observerKey = 'synthetic-secret';
  item.body = Buffer.from(JSON.stringify(observation)).toString('base64');
  reject(report);
});

test('rejects an unjustified skip', () => {
  const report = copy();
  spec(report, 'unavailable required observer').tests[0].annotations[0].description = 'Skipped for convenience';
  reject(report);
});
