const loginSection = document.querySelector('#login-section');
const workspaceSection = document.querySelector('#workspace-section');
const taskSection = document.querySelector('#task-section');
const projectList = document.querySelector('#project-list');
const taskList = document.querySelector('#task-list');
const message = document.querySelector('#message');
let projects = [];
let activeProject = null;
let visibleTasks = [];

async function api(path, options = {}) {
  const response = await fetch(path, { ...options, headers: { 'content-type': 'application/json', ...options.headers } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data;
}

function render() {
  loginSection.hidden = Boolean(document.body.dataset.signedIn);
  workspaceSection.hidden = !document.body.dataset.signedIn;
  projectList.replaceChildren();
  for (const project of projects) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = project.name;
    button.addEventListener('click', async () => {
      activeProject = project;
      visibleTasks = await api(`/api/tasks?projectId=${encodeURIComponent(project.id)}`);
      render();
    });
    projectList.append(button);
  }
  taskSection.hidden = !activeProject;
  if (!activeProject) return;
  document.querySelector('#active-project').textContent = activeProject.name;
  taskList.replaceChildren();
  for (const task of visibleTasks) {
    const item = document.createElement('li');
    item.dataset.testid = 'task-item';
    item.dataset.marker = task.marker;
    item.textContent = task.title;
    taskList.append(item);
  }
}

async function initialize() {
  try {
    await api('/api/me');
    document.body.dataset.signedIn = 'true';
    projects = await api('/api/projects');
    activeProject = projects[0] || null;
    if (activeProject) visibleTasks = await api(`/api/tasks?projectId=${encodeURIComponent(activeProject.id)}`);
  } catch {
    document.body.dataset.signedIn = '';
  }
  render();
}

document.querySelector('#login-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  try {
    await api('/api/login', { method: 'POST', body: JSON.stringify({ email: form.get('email'), password: form.get('password') }) });
    message.textContent = 'Signed in';
    await initialize();
  } catch (error) { message.textContent = error.message; }
});

document.querySelector('#project-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  try {
    activeProject = await api('/api/projects', { method: 'POST', body: JSON.stringify({ name: form.get('name') }) });
    projects.push(activeProject);
    visibleTasks = [];
    message.textContent = 'Project created';
    render();
  } catch (error) { message.textContent = error.message; }
});

document.querySelector('#task-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  try {
    const task = await api('/api/tasks', { method: 'POST', body: JSON.stringify({ title: form.get('title'), marker: form.get('marker'), projectId: activeProject.id }) });
    visibleTasks.push(task);
    message.textContent = 'Task added';
    render();
  } catch (error) { message.textContent = error.message; }
});

initialize();
