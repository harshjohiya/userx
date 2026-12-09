import { approvedWorkflow } from '../../packages/assisted-journey/author.mjs';

export default await approvedWorkflow(new URL('./session.json', import.meta.url), process.env.USERX_TRACE_APPROVAL);
