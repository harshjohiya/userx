import profiles from './registry.mjs';
import { baselineTasksProject } from './baseline-tasks.mjs';

export default [...profiles, baselineTasksProject()];
