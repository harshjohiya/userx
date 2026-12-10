import { randomUUID } from 'node:crypto';

const origin = 'http://127.0.0.1:3456';
const projectPage = '/projects/:project-id/:view-id';
const title = 'Synthetic application task';
const wrongTitle = 'Controlled synthetic title mismatch';
const projectTitle = 'UserX synthetic project';
const attested = { status: 'ok', authorized: true, independentOfAction: true, scoped: true, fresh: true, complete: true };
const numeric = (value) => Number.isSafeInteger(value) && value > 0;

async function api(path, signal, { token, method = 'GET', body } = {}) {
  return fetch(origin + path, { method, signal, redirect: 'error', cache: 'no-store',
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}) });
}
async function required(path, signal, options) {
  const response = await api(path, signal, options);
  if (!response.ok) throw new Error('LOCAL_FIXTURE_REQUIRED');
  return response.json();
}

async function setup(phase, signal) {
  if (process.env.USERX_VIKUNJA_FIXTURE !== '1') throw new Error('LOCAL_FIXTURE_REQUIRED');
  await required('/api/v1/info', signal);
  const username = `ux${randomUUID().replaceAll('-', '').slice(0, 18)}`;
  const password = `Ux!${randomUUID()}`;
  const body = { username, password, email: `${username}@example.test` };
  await required('/api/v1/register', signal, { method: 'POST', body });
  const login = () => required('/api/v1/login', signal, { method: 'POST', body: { username, password, long_token: false } });
  const { token } = await login();
  const read = phase === 'execution' ? (await login()).token : token;
  const profile = await required('/api/v1/user', signal, { token: read });
  const project = await required('/api/v2/projects', signal, { token, method: 'POST', body: { title: projectTitle } });
  const view = project.views?.find(({ view_kind }) => view_kind === 'list');
  if (!numeric(project.id) || !numeric(view?.id) || !numeric(profile.id) || typeof token !== 'string' || typeof read !== 'string') {
    throw new Error('LOCAL_FIXTURE_REQUIRED');
  }
  const path = `/projects/${project.id}/${view.id}`;
  return { path, project: project.id, owner: profile.id, token, read, readyFields: { [projectPage]: 'task-title' },
    routeParams: { 'project-id': String(project.id), 'view-id': String(view.id) },
    storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: 'token', value: token }] }] } };
}

async function refreshedTasks(page, seed) {
  const requestPath = `/api/v2/projects/${seed.project}/views/${seed.routeParams['view-id']}/tasks`;
  const response = page.waitForResponse((value) => new URL(value.url()).pathname === requestPath && value.ok());
  // Consume the wait on navigation failure to avoid a later unhandled rejection.
  await Promise.all([page.reload(), response]);
  const rows = page.locator('.single-task a.task-link');
  await rows.first().waitFor({ state: 'visible', timeout: 5000 });
  const titles = await rows.allTextContents();
  return { ...attested, refreshed: true, records: titles.map((value) => ({ title: value.trim() })) };
}

async function savedTasks(seed, signal) {
  const response = await api(`/api/v1/projects/${seed.project}/tasks`, signal, { token: seed.read });
  if (!response.ok) return { status: [401, 403].includes(response.status) ? 'unauthorized' : 'unavailable' };
  const tasks = await response.json();
  if (!Array.isArray(tasks) || Number(response.headers.get('x-pagination-total-pages') ?? 1) > 1 ||
      tasks.some((row) => typeof row?.title !== 'string' || !numeric(row.id))) return { status: 'malformed' };
  return { ...attested, records: tasks.map((row) => ({
    title: row.title, ownership: row.created_by?.id === seed.owner, project: row.project_id === seed.project,
  })) };
}

async function incorrectTitle(seed, signal) {
  const route = `/api/v1/projects/${seed.project}/tasks`;
  const rows = await required(route, signal, { token: seed.token });
  const task = Array.isArray(rows) && rows.length === 1 && rows[0];
  if (!task || task.title !== title || task.project_id !== seed.project || task.created_by?.id !== seed.owner || !numeric(task.id)) {
    throw new Error('LOCAL_FIXTURE_REQUIRED');
  }
  await required(`/api/v1/tasks/${task.id}`, signal, { token: seed.token, method: 'POST', body: { ...task, title: wrongTitle } });
  const saved = await required(route, signal, { token: seed.read });
  if (saved.length !== 1 || saved[0].id !== task.id || saved[0].title !== wrongTitle) throw new Error('LOCAL_FIXTURE_REQUIRED');
}

const route = (path, method = 'GET', query) => ({ origin, method, path, ...(query ? { query } : {}) });

export function vikunjaProject(mode) {
  return {
    id: 'vikunja', name: 'Vikunja (Synthetic)', integrationRevision: 'r1', templateLabel: 'Use Vikunja evidence template',
    completionTarget: { role: 'link', name: title },
    fixtureNote: 'The trusted fixture provisions a new synthetic account and project for each discovery and run.' +
      (mode === 'fault' ? ' The selected fault mode then changes the title of only the newly created synthetic task.' : ''),
    scope: {
      schemaVersion: 1, authorized: true, staging: false, url: origin + projectPage, workflowId: 'vikunja-create-task', contractRevision: 'r1',
      objective: 'Create a synthetic task and verify the refreshed title and saved ownership.', pages: [projectPage],
      routeParams: ['project-id', 'view-id'],
      requests: [
        route('/api/v2/info'), route('/api/v2/user'), route('/api/v2/avatar/*', 'GET', '*'),
        route('/api/v2/projects', 'GET', '*'), route('/api/v2/labels', 'GET', '*'), route('/api/v2/notifications', 'GET', '*'),
        route('/api/v2/projects/:project-id'), route('/api/v2/projects/:project-id/views/:view-id/tasks', 'GET', '*'),
        route('/api/v2/projects/:project-id/tasks/bulk', 'POST'),
      ],
      labels: ['Add', title, projectTitle], clicks: ['Add'], fileInputs: [], fixtureModule: './vikunja.mjs',
      controls: [{ name: 'Add', selector: '.list-view__add-task .add-task-button' }],
      inputs: [{ id: 'task-title', selector: '.list-view__add-task textarea', entries: [{ id: 'synthetic-task-title', value: title }] }],
    },
    defaults: [
      { id: 'refreshed-tasks', role: 'ui', count: 1, fields: { title } },
      { id: 'saved-tasks', role: 'saved', count: 1, fields: { title, ownership: true, project: true } },
    ],
    observers: [
      { id: 'refreshed-tasks', role: 'ui', label: 'Refreshed task list', fields: ['title'] },
      { id: 'saved-tasks', role: 'saved', label: 'Saved project task', fields: ['title', 'ownership', 'project'] },
    ],
    fixture: { setup, ui: { 'refreshed-tasks': refreshedTasks }, saved: { 'saved-tasks':
      mode === 'diagnostic' ? async () => ({ status: 'unavailable' }) : savedTasks },
    ...(mode === 'fault' ? { afterJourney: incorrectTitle } : {}) },
  };
}
