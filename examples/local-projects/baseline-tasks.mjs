import { randomUUID } from 'node:crypto';

const title = 'UserX synthetic task';
const marker = '874cb996-fc6a-4c1b-9084-39f74ef85ecd';
const attested = { status: 'ok', authorized: true, independentOfAction: true, scoped: true, fresh: true, complete: true };
const storageState = (cookie, domain) => ({ origins: [], cookies: [
  { name: 'baseline_session', value: cookie, domain, path: '/', expires: -1, httpOnly: true, secure: false, sameSite: 'Strict' },
] });

export function baselineTasksProject({ port = Number(process.env.BASELINE_PORT ?? 4178), mode = () => process.env.USERX_BASELINE_MODE ?? 'correct' } = {}) {
  if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new Error('INVALID_PORT');
  const domain = '127.0.0.1';
  const origin = 'http://' + domain + ':' + port;
  const request = (path, { signal, payload, headers = {} } = {}) => fetch(origin + path, {
    signal, redirect: 'error', cache: 'no-store', method: payload ? 'POST' : 'GET',
    ...(payload && { body: JSON.stringify(payload) }),
    headers: { ...headers, ...(payload && { 'content-type': 'application/json' }) },
  });
  const json = async (path, options) => {
    const response = await request(path, options);
    if (!response.ok) throw new Error('LOCAL_FIXTURE_REQUIRED');
    return { data: await response.json(), response };
  };
  const route = (path, method = 'GET', query) => ({ origin, path, method, ...(query && { query }) });
  const setup = async (phase, signal) => {
    const runId = randomUUID();
    const { data: { email, password, userId, observerKey } } =
      await json('/__fixture', { signal, payload: { runId, mode: phase === 'execution' ? mode() : 'correct' } });
    const { response } = await json('/api/login', { signal, payload: { email, password } });
    const cookie = /^baseline_session=([a-f0-9-]{36});/u.exec(response.headers.get('set-cookie') ?? '')?.[1];
    if (!cookie) throw new Error('LOCAL_FIXTURE_REQUIRED');
    const { data: project } = await json('/api/projects', { signal, payload: { name: 'Synthetic project' },
      headers: { cookie: 'baseline_session=' + cookie } });
    return { cookie, runId, userId, observerKey, projectId: project.id, storageState: storageState(cookie, domain),
      readyFields: { '/': 'task-title' } };
  };
  return {
    id: 'baseline-tasks', name: 'Baseline Tasks (Synthetic)', integrationRevision: 'r1',
    templateLabel: 'Use Baseline Tasks evidence template',
    fixtureNote: 'A new synthetic account and project scope each run. One approved browser request adds a task.',
    completionTargets: [{ role: 'heading', name: 'Tasks' }, { role: 'heading', name: 'Your projects' }],
    scope: {
      schemaVersion: 1, authorized: true, staging: false, url: origin + '/', workflowId: 'baseline-create-task', contractRevision: 'r1',
      objective: 'Add a task and check its title, ownership and saved count.', pages: ['/'],
      requests: [route('/client.js'), route('/api/me'), route('/api/projects'), route('/api/tasks', 'GET', '*'), route('/api/tasks', 'POST')],
      labels: ['Add task', 'Tasks', 'Your projects'], clicks: ['Add task'], fileInputs: [], fixtureModule: './baseline-tasks.mjs',
      inputs: [
        { id: 'task-title', selector: '#task-form input[name="title"]', entries: [{ id: 'synthetic-title', value: title }] },
        { id: 'task-marker', selector: '#task-form input[name="marker"]', entries: [{ id: 'synthetic-marker', value: marker }] },
      ],
    },
    observers: [
      { id: 'refreshed-tasks', role: 'ui', label: 'Refreshed task list', fields: ['title'] },
      { id: 'saved-tasks', role: 'saved', label: 'Saved task records', fields: ['title', 'ownership', 'project'] },
    ],
    defaults: [
      { id: 'refreshed-tasks', role: 'ui', count: 1, fields: { title } },
      { id: 'saved-tasks', role: 'saved', count: 1, fields: { title, ownership: true, project: true } },
    ],
    fixture: {
      setup,
      ui: { 'refreshed-tasks': async (page, seed) => {
        const response = page.waitForResponse((value) => value.url() === origin + '/api/tasks?projectId=' + seed.projectId && value.ok());
        await Promise.all([response, page.reload()]);
        await page.getByRole('heading', { name: 'Tasks', exact: true }).waitFor({ state: 'visible' });
        const titles = await page.locator('[data-marker="' + marker + '"]').allTextContents();
        return { ...attested, refreshed: true, records: titles.map((value) => ({ title: value.trim() })) };
      } },
      saved: { 'saved-tasks': async (seed, signal) => {
        const query = new URLSearchParams({ runId: seed.runId, marker });
        const result = await request('/__observer/tasks?' + query, { signal, headers: { 'x-observer-key': seed.observerKey } });
        if (!result.ok) return { status: [401, 403].includes(result.status) ? 'unauthorized' : 'unavailable' };
        const { tasks } = await result.json();
        if (!Array.isArray(tasks) || tasks.some((task) => task?.marker !== marker || typeof task.title !== 'string' ||
            typeof task.id !== 'string')) return { status: 'malformed' };
        return { ...attested, records: tasks.map((task) => ({ title: task.title, ownership: task.ownerId === seed.userId,
          project: task.projectId === seed.projectId })) };
      } },
    },
  };
}
