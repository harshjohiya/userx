import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

type Mode = 'correct' | 'missing-after-refresh' | 'wrong-owner-project' | 'duplicate' | 'observer-unavailable';
type Project = { id: string; name: string; ownerId: string };
type Task = { id: string; marker: string; title: string; ownerId: string; projectId: string; displayProjectId: string };
type Run = {
  id: string; mode: Mode; userId: string; email: string; password: string; observerKey: string;
  projects: Project[]; tasks: Task[];
};

const runs = new Map<string, Run>();
const sessions = new Map<string, string>();
const modes: Mode[] = ['correct', 'missing-after-refresh', 'wrong-owner-project', 'duplicate', 'observer-unavailable'];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const html = readFileSync(fileURLToPath(new URL('./index.html', import.meta.url)), 'utf8');
const client = readFileSync(fileURLToPath(new URL('./client.js', import.meta.url)), 'utf8');
const guide = readFileSync(fileURLToPath(new URL('./adaptive-guide.html', import.meta.url)), 'utf8');
const guideScript = readFileSync(fileURLToPath(new URL('./adaptive-guide.js', import.meta.url)), 'utf8');
const port = Number(process.env.BASELINE_PORT ?? 4178);

function send(res: ServerResponse, status: number, value: unknown, headers: Record<string, string> = {}): void {
  const body = typeof value === 'string' ? value : JSON.stringify(value);
  res.writeHead(status, { 'content-type': typeof value === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
  res.end(body);
}

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16_384) throw new Error('Request body too large');
    chunks.push(chunk);
  }
  const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Expected JSON object');
  return parsed as Record<string, unknown>;
}

function equalSecret(actual: string, expected: string): boolean {
  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function currentRun(req: IncomingMessage): Run | undefined {
  const cookie = req.headers.cookie?.match(/(?:^|; )baseline_session=([^;]+)/)?.[1];
  return cookie ? runs.get(sessions.get(cookie) ?? '') : undefined;
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
    if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { ok: true });
    if (req.method === 'GET' && ['/guide', '/guide-detour'].includes(url.pathname)) {
      return send(res, 200, url.pathname === '/guide' ? guide :
        '<!doctype html><h1>Setup is unavailable</h1><a href="/guide">Return to workspace guide</a>',
      { 'content-type': 'text/html; charset=utf-8' });
    }
    if (req.method === 'GET' && url.pathname === '/adaptive-guide.js') {
      return send(res, 200, guideScript, { 'content-type': 'text/javascript; charset=utf-8' });
    }
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(html);
    }
    if (req.method === 'GET' && url.pathname === '/client.js') {
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(client);
    }
    if (req.method === 'POST' && url.pathname === '/__fixture') {
      const data = await body(req);
      if (typeof data.runId !== 'string' || !uuid.test(data.runId) || !modes.includes(data.mode as Mode) || runs.has(data.runId)) {
        return send(res, 400, { error: 'Invalid or reused fixture' });
      }
      const run: Run = {
        id: data.runId, mode: data.mode as Mode, userId: randomUUID(),
        email: `user-${data.runId}@example.test`, password: randomUUID(), observerKey: randomUUID(),
        projects: [], tasks: [],
      };
      runs.set(run.id, run);
      return send(res, 201, { runId: run.id, mode: run.mode, email: run.email, password: run.password, observerKey: run.observerKey, userId: run.userId });
    }
    if (req.method === 'POST' && url.pathname === '/api/login') {
      const data = await body(req);
      const run = [...runs.values()].find(item => item.email === data.email && typeof data.password === 'string' && equalSecret(data.password, item.password));
      if (!run) return send(res, 401, { error: 'Invalid sign in' });
      const session = randomUUID();
      sessions.set(session, run.id);
      return send(res, 200, { userId: run.userId }, { 'set-cookie': `baseline_session=${session}; HttpOnly; SameSite=Strict; Path=/` });
    }
    const run = currentRun(req);
    if (req.method === 'GET' && url.pathname === '/api/me') return send(res, run ? 200 : 401, run ? { userId: run.userId, email: run.email } : { error: 'Sign in required' });
    if (req.method === 'GET' && url.pathname === '/api/projects') return run ? send(res, 200, run.projects) : send(res, 401, { error: 'Sign in required' });
    if (req.method === 'POST' && url.pathname === '/api/projects') {
      if (!run) return send(res, 401, { error: 'Sign in required' });
      const data = await body(req);
      if (typeof data.name !== 'string' || !data.name.trim()) return send(res, 400, { error: 'Project name required' });
      const project = { id: randomUUID(), name: data.name.trim(), ownerId: run.userId };
      run.projects.push(project);
      return send(res, 201, project);
    }
    if (req.method === 'GET' && url.pathname === '/api/tasks') {
      if (!run) return send(res, 401, { error: 'Sign in required' });
      const projectId = url.searchParams.get('projectId');
      const visible = run.tasks.filter(task => task.displayProjectId === projectId);
      return send(res, 200, [...new Map(visible.map(task => [task.marker, { id: task.id, title: task.title, marker: task.marker }])).values()]);
    }
    if (req.method === 'POST' && url.pathname === '/api/tasks') {
      if (!run) return send(res, 401, { error: 'Sign in required' });
      const data = await body(req);
      if (typeof data.title !== 'string' || !data.title.trim() || typeof data.marker !== 'string' || !uuid.test(data.marker) || typeof data.projectId !== 'string') return send(res, 400, { error: 'Invalid task' });
      if (!run.projects.some(project => project.id === data.projectId)) return send(res, 400, { error: 'Unknown project' });
      const task: Task = {
        id: randomUUID(), marker: data.marker, title: data.title.trim(),
        ownerId: run.mode === 'wrong-owner-project' ? 'other-user' : run.userId,
        projectId: run.mode === 'wrong-owner-project' ? 'other-project' : data.projectId,
        displayProjectId: data.projectId,
      };
      if (run.mode !== 'missing-after-refresh') run.tasks.push(task);
      if (run.mode === 'duplicate') run.tasks.push({ ...task, id: randomUUID() });
      return send(res, 201, task);
    }
    if (req.method === 'GET' && url.pathname === '/__observer/tasks') {
      const observed = runs.get(url.searchParams.get('runId') ?? '');
      if (!observed || typeof req.headers['x-observer-key'] !== 'string' || !equalSecret(req.headers['x-observer-key'], observed.observerKey)) return send(res, 403, { error: 'Observer authorization required' });
      if (observed.mode === 'observer-unavailable') return send(res, 503, { error: 'Read observer unavailable' });
      const marker = url.searchParams.get('marker');
      return send(res, 200, { tasks: observed.tasks.filter(task => task.marker === marker).map(({ id, marker: taskMarker, title, ownerId, projectId }) => ({ id, marker: taskMarker, title, ownerId, projectId })) });
    }
    return send(res, 404, { error: 'Not found' });
  } catch (error) {
    return send(res, 400, { error: error instanceof Error ? error.message : 'Bad request' });
  }
}).listen(port, '127.0.0.1', () => console.log(`Baseline demo listening on http://127.0.0.1:${port}`));
