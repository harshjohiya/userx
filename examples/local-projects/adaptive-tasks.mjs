import { baselineTasksProject } from './baseline-tasks.mjs';

export function adaptiveTasksProject(options) {
  const baseline = baselineTasksProject(options);
  const origin = new URL(baseline.scope.url).origin;
  const guide = (role, name) => ({ page: '/guide', role, name });
  const readGuide = (role, name, target) => ({ ...guide(role, name), interaction: 'read', ...(target ? { target } : {}) });
  const controls = [
    guide('heading', 'Workspace setup guide'), readGuide('link', 'Quick task setup', '/guide-detour'),
    readGuide('button', 'Workspace menu'), readGuide('button', 'Open workspace'),
    readGuide('tab', 'Team settings'), readGuide('tab', 'Personal workspace'),
    { ...guide('dialog', 'Workspace choice'), unexpected: true },
    readGuide('link', 'Continue to task workspace', '/'),
    { page: '/guide-detour', role: 'heading', name: 'Setup is unavailable' },
    { page: '/guide-detour', role: 'link', name: 'Return to workspace guide', target: '/guide', interaction: 'read', recovery: true },
    { page: '/', role: 'heading', name: 'Tasks' }, { page: '/', role: 'button', name: 'Add task', interaction: 'mutation', inputs: ['task-title', 'task-marker'] },
  ];
  return { ...baseline, id: 'adaptive-tasks', name: 'Adaptive Tasks (Synthetic)',
    scope: { ...baseline.scope, url: origin + '/guide', workflowId: 'adaptive-create-task',
      objective: 'Find Add task through the workspace setup guide. Reach the task form and propose the single task creation for human approval.',
      pages: ['/guide', '/guide-detour', '/'],
      labels: [...new Set([...baseline.scope.labels, ...controls.map(({ name }) => name)])],
      requests: [...baseline.scope.requests, { method: 'GET', origin, path: '/adaptive-guide.js' }],
      adaptive: { synthetic: true, pages: ['/guide', '/guide-detour', '/'], controls, goal: { page: '/', role: 'button', name: 'Add task' }, reads: [
        { path: '/adaptive-guide.js', type: 'script' }, { path: '/client.js', type: 'script' },
        { path: '/api/me', type: 'fetch' }, { path: '/api/projects', type: 'fetch' },
        { path: '/api/tasks', type: 'fetch', query: 'fixture-project' },
      ] },
    },
    fixture: { ...baseline.fixture, async setup(phase, signal) {
      const seed = await baseline.fixture.setup(phase, signal);
      return { ...seed, adaptiveCookie: 'baseline_session=' + seed.cookie };
    } },
  };
}
