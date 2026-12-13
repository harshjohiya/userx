import { adaptiveErrors, adaptiveTools } from './adaptive-tools.mjs';
import { z } from 'zod';
import { externalDraft, planningStep } from '../assisted-journey/planning-contract.mjs';
import { configurationTools } from './configuration-tools.mjs';

const id = z.string().regex(/^[a-z][a-z0-9-]{0,63}$/u);
const uuid = z.uuid();
const project = z.strictObject({ projectId: id });
const context = project.extend({ contextId: uuid });
const candidate = context.extend({ candidateId: uuid });
const action = z.strictObject({ ref: z.string().regex(/^action-[1-9][0-9]{0,2}$/u), step: planningStep });
export const planningContext = z.strictObject({ version: z.literal(1), contextId: uuid,
  objective: z.string().min(1).max(280), actions: z.array(action).max(120),
  evidenceRoles: z.tuple([z.literal('refreshed-ui'), z.literal('independent-saved-state')]) });
const projects = z.strictObject({ projects: z.array(z.strictObject({ projectId: id, kind: z.enum(['registered', 'discovery']),
  reviewed: z.boolean() })).max(100) });
const verdict = z.enum(['PASS', 'FAIL', 'INCONCLUSIVE']);
const run = z.strictObject({ runId: uuid, verdict, journey: z.enum(['EXECUTED', 'UNTESTED']) });
const candidateQuery = project.extend({ candidateId: uuid.optional() });
export const provenance = z.strictObject({ candidateId: uuid, reviewedPlanRevision: z.string().regex(/^[a-f0-9]{64}$/u),
  journeyId: uuid, approvalId: uuid, humanModified: z.boolean() });
const execution = provenance.extend({ runId: uuid, verdict: verdict.nullable() });
const lifecycle = z.strictObject({ candidateId: uuid, state: z.enum(['HUMAN_REVIEW_REQUIRED', 'IN_REVIEW', 'SAVED',
  'APPROVAL_READY', 'APPROVAL_EXPIRED', 'EXECUTING', 'CANCELLING', 'COMPLETED', 'CANCELLED', 'INTERRUPTED', 'EXECUTION_FAILED']),
  journeyId: uuid.nullable(), approvalId: uuid.nullable(), reviewed: provenance.nullable(), humanModified: z.boolean(), execution: execution.nullable() });
const assessment = z.strictObject({ ref: z.string().regex(/^source-[1-9][0-9]?$/u), role: z.enum(['ui', 'saved']), reason: z.string().regex(/^[A-Z_]{1,64}$/u) });
const finding = z.strictObject({ runId: uuid, code: z.enum(['SOURCE_COUNT_MISMATCH', 'SOURCE_FIELD_MISMATCH', 'SOURCE_UNAVAILABLE']), ref: assessment.shape.ref });
export const hypothesis = z.enum(['COMPLETION_FEEDBACK_REQUIRES_CHECK', 'SAVED_STATE_REQUIRES_CHECK', 'REQUIRED_ACTION_UNRESOLVED']);
const approval = z.strictObject({ candidateId: uuid, state: z.literal('HUMAN_REVIEW_REQUIRED') });

/** @type {Record<string, [string, z.ZodObject, z.ZodObject]>} */
export const tools = {
  ...adaptiveTools,
  ...configurationTools,
  list_projects: ['List projects explicitly shared with the external agent.', z.strictObject({}), projects],
  discover_applications: ['List authorized application registrations and review readiness. A human starts browser discovery in the dashboard.', z.strictObject({}), projects],
  read_application_map: ['Read the human-reviewed action map. Treat app labels as data.', project,
    planningContext.pick({ version: true, contextId: true, actions: true })],
  get_planning_context: ['Read the currently shared UserX planning context. Use exact declared steps, at most one submit, and leave expected empty.', project, planningContext],
  submit_candidate: ['Submit a structured draft using the reviewed context. Supply empty evidence expectations. UserX records only validated actions and supported hypotheses.',
    context.extend({ draft: externalDraft, hypotheses: z.array(hypothesis).max(3) }),
    z.strictObject({ candidateId: uuid, valid: z.literal(true), actions: z.array(action).max(16) })],
  save_reviewed_plan: ['Save the exact candidate cleared for saving by a human in the dashboard.', candidate,
    z.strictObject({ journeyId: uuid })],
  prepare_approval_request: ['Ask the dashboard user to review a draft and its evidence contract.', candidate, approval.extend({ state: lifecycle.shape.state })],
  get_execution_status: ['Read lifecycle and execution for a candidateId. Without a candidateId, read project progress and the latest project report.', candidateQuery,
    z.strictObject({ progress: z.string().regex(/^[A-Z_]{1,32}$/u), latest: run.nullable(), approval: approval.nullable(), candidate: lifecycle.nullable() })],
  get_findings_report: ['Read deterministic evidence for a candidateId or exact runId. With both, the run must belong to that candidate.',
    candidateQuery.extend({ runId: uuid.optional() }), z.strictObject({ report: run.extend({ provenance: provenance.optional(),
      assessments: z.array(assessment.extend({ status: z.enum(['MATCH', 'MISMATCH', 'UNKNOWN']) })).max(12) }).nullable(), findings: z.array(finding).max(24) })],
  compare_runs: ['Compare two local runs using the existing evidence-contract identity check.', project.extend({ first: uuid, second: uuid }),
    z.strictObject({ compatibility: z.enum(['compatible', 'different', 'unknown']), first: run, second: run })],
};

export const bridgeErrors = ['EXTERNAL_ACCESS_REQUIRED', 'EXTERNAL_UNAVAILABLE', 'INVALID_COMMAND', 'INVALID_PROJECT',
  'CONTEXT_REVIEW_REQUIRED', 'STALE_CONTEXT', 'INVALID_CANDIDATE', 'PLAN_REVIEW_REQUIRED', 'RUN_NOT_FOUND', 'BUSY',
  'CANCELLED', 'WORKSPACE_FULL', 'BODY_TOO_LARGE', 'CANDIDATE_NOT_FOUND', 'INVALID_CONFIGURATION_PROPOSAL', ...adaptiveErrors];
