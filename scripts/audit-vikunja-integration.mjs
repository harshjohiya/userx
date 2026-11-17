// Reproducible static inspection of the *existing* Vikunja research code.
// Counts are code-size indicators, NOT person-minutes, onboarding effort,
// defect diagnosis time or a product-value result.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';

const paths = {
  sharedAppAdapter: 'experiments/real-app-vikunja/vikunja.ts',
  sharedFaultFixtures: 'experiments/real-app-vikunja/fault-fixtures.ts',
  nativePositive: 'tests/real-app-vikunja/native.spec.ts',
  nativeFault: 'tests/real-app-vikunja/fault-native.spec.ts',
  helperPositive: 'tests/real-app-vikunja/helper.spec.ts',
  helperFault: 'tests/real-app-vikunja/fault-helper.spec.ts',
  helperClassifier: 'experiments/outcome-helper/classify-outcome.ts',
  sharedPlaywrightConfig: 'playwright.vikunja.config.ts',
  sharedTsConfig: 'tsconfig.vikunja.json',
  sharedPositiveRunner: 'scripts/run-real-app-vikunja.mjs',
  sharedNegativeRunner: 'scripts/run-vikunja-controlled-faults.mjs',
  sharedPositiveChecker: 'scripts/check-real-app-vikunja.mjs',
  sharedNegativeChecker: 'scripts/check-vikunja-controlled-faults.mjs',
};

function metrics(file) {
  const raw = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const lines = raw.replace(/\n$/, '').split('\n');
  return {
    file,
    totalLines: lines.length,
    nonblankLines: lines.filter(line => line.trim().length > 0).length,
    importStatements: lines.filter(line => /^import\s/.test(line)).length,
    sha256: createHash('sha256').update(raw).digest('hex'),
  };
}
const inspected = Object.fromEntries(Object.entries(paths).map(([key, path]) => [key, metrics(path)]));
const sum = (...keys) => keys.reduce((n, key) => n + inspected[key].totalLines, 0);
const sharedAppLines = sum('sharedAppAdapter', 'sharedFaultFixtures');
const nativeTestLines = sum('nativePositive', 'nativeFault');
const helperTestLines = sum('helperPositive', 'helperFault');
const classifierLines = inspected.helperClassifier.totalLines;
const extraHelperLines = helperTestLines + classifierLines - nativeTestLines;
const sharedResearchHarnessLines = sum(
  'sharedPlaywrightConfig', 'sharedTsConfig',
  'sharedPositiveRunner', 'sharedNegativeRunner',
  'sharedPositiveChecker', 'sharedNegativeChecker',
);

// Fail closed if someone changes the candidate experiment's basic parity scope.
// This does NOT prove correctness; separately retain the actual CI behavioral gates.
const native = readFileSync(paths.nativePositive, 'utf8') + readFileSync(paths.nativeFault, 'utf8');
const helper = readFileSync(paths.helperPositive, 'utf8') + readFileSync(paths.helperFault, 'utf8');
for (const text of ['correct task outcome on Vikunja', 'required observer unavailable', 'duplicate', 'missing']) {
  assert(native.includes(text) && helper.includes(text), 'Arm parity scenario missing: ' + text);
}
assert(native.includes('observeVikunja') && helper.includes('observeVikunja'), 'Must use shared observer');
assert(native.includes('seedControlledFault') && helper.includes('seedControlledFault'), 'Both arms must use the identical real-app fault fixture');
assert(helper.includes('classifyOutcome('), 'B must use classifier');
assert(!native.includes('classifyOutcome('), 'C must not use UserX classifier');

const report = {
  kind: 'static_source_audit_not_human_study',
  scope: 'Vikunja v2.8.0 existing researcher-authored integration',
  comparison: 'Strong native Playwright C versus tiny research helper B',
  sharedAppAdapterAndFaultFixtureLines: sharedAppLines,
  nativeArmTestLines: nativeTestLines,
  helperArmTestLines: helperTestLines,
  helperClassifierLines: classifierLines,
  extraHelperArmAndClassifierLinesComparedWithNativeTests: extraHelperLines,
  sharedResearchHarnessLines,
  observedDeveloperIntegrationMinutes: null,
  observedDeveloperDiagnosisMinutes: null,
  observedParticipantCount: 0,
  verdict: 'NEEDS CLARIFICATION',
  cautions: [
    'Files are existing researcher-created code, not independent participant implementations.',
    'Both arms use the same app fixture and authorized read observer; this shared burden is not eliminated by B.',
    'Source lines mix blank/comment/import code and do not estimate person-hours or installation complexity.',
    'The helper is not a standalone package or product; no A (dashboard/CLI) evaluation exists.',
    'The browser evidence gates must run separately; this source audit alone does not detect app defects.',
  ],
  inspectedFiles: inspected,
};
assert(report.observedDeveloperIntegrationMinutes === null && report.observedParticipantCount === 0);
console.log(JSON.stringify(report, null, 2));
