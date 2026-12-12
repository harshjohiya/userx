const steps = ['navigate', 'read-click', 'attach', 'fill', 'select', 'click', 'wait-visible'] as const;
const stages = ['fixture-setup', 'browser-setup', 'post-submit-fixture', 'journey'] as const;

export const executionReasons = {
  ACTION_TIMEOUT: 'The browser action timed out before it could complete.',
  JOURNEY_TIMEOUT: 'The overall execution deadline expired during this operation.',
  ACTION_NOT_PERMITTED: 'The registered read-only control was unavailable or ambiguous.',
  READ_BOUNDARY_BLOCKED: 'The read-only request boundary blocked the journey.',
  NAVIGATION_BLOCKED: 'The browser did not reach the authorized page.',
  INVALID_SYNTHETIC_ASSET: 'The registered synthetic file was unavailable or invalid.',
  SUBMIT_NOT_OBSERVED: 'No completed authorized submit request was observed.',
  SUBMIT_REJECTED: 'The authorized submit request did not succeed.',
  COMPETING_SUBMIT: 'More than one submit request was observed.',
  FIXTURE_SETUP_FAILED: 'The isolated test fixture could not be prepared.',
  BROWSER_SETUP_FAILED: 'The browser session could not be prepared.',
  POST_SUBMIT_FIXTURE_FAILED: 'The fixture operation after submit failed.',
  OPERATION_FAILED: 'The operation ended before it could complete.',
} as const;

type Reason = keyof typeof executionReasons;
export type ExecutionDiagnostic = {
  step: number | null;
  action: typeof steps[number] | typeof stages[number];
  reason: Reason;
};

export function parseExecutionDiagnostic(value: unknown): ExecutionDiagnostic | undefined {
  if (!value || typeof value !== 'object') return;
  const { step, action, reason } = value as Record<string, unknown>;
  if (typeof reason !== 'string' || !Object.hasOwn(executionReasons, reason)) return;
  const stepAction = steps.find((name) => name === action);
  if (stepAction && typeof step === 'number' && Number.isInteger(step) && step >= 1 && step <= 16) {
    return { step, action: stepAction, reason: reason as Reason };
  }
  const stage = stages.find((name) => name === action);
  if (stage && step === null) return { step, action: stage, reason: reason as Reason };
}
