import { traceProject } from './trace.mjs';
import { vikunjaProject } from './vikunja.mjs';

const trace = traceProject({ unavailable: process.env.USERX_FOUNDER_OBSERVER === 'unavailable' });
const vikunja = vikunjaProject(process.env.USERX_VIKUNJA_MODE);
export default process.env.USERX_START_PROJECT === 'vikunja' ? [vikunja, trace] : [trace, vikunja];
