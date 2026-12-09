import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createSession } from './session.mjs';
import { traceProject } from './project.mjs';

const errors = new Set(['INVALID_COMMAND', 'INVALID_PROJECT', 'INVALID_SESSION', 'INVALID_PLAN', 'INVALID_STEP',
  'PLAN_REVIEW_REQUIRED', 'DISCOVERY_REQUIRED', 'UNKNOWN_OBSERVER', 'CONTRACT_REVISION_CONFLICT', 'REVISION_LIMIT',
  'BUSY', 'CANCELLED', 'PREVIEW_REQUIRED', 'MODEL_UNAVAILABLE', 'MODEL_TIMEOUT', 'MODEL_INVALID_OUTPUT', 'MODEL_REQUEST_FAILED',
  'MODEL_INPUT_TOO_LARGE', 'NAVIGATION_BLOCKED', 'LOCAL_FIXTURE_REQUIRED', 'BODY_TOO_LARGE']);
const headers = {
  'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
  'cross-origin-resource-policy': 'same-origin', 'x-frame-options': 'DENY',
  'content-security-policy': "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};
const assets = new Map([['js', 'text/javascript; charset=utf-8'], ['css', 'text/css; charset=utf-8'],
  ['svg', 'image/svg+xml'], ['png', 'image/png'], ['woff2', 'font/woff2']]);
const asset = /^\/assets\/[a-zA-Z0-9_-]+\.(js|css|svg|png|woff2)$/u;

function reply(response, code, data, contentType = 'application/json; charset=utf-8') {
  response.writeHead(code, { ...headers, 'content-type': contentType });
  response.end(contentType.startsWith('application/json') ? JSON.stringify(data) : data);
}

async function json(request) {
  const limit = 64 * 1024;
  if (Number(request.headers['content-length']) > limit) throw new Error('BODY_TOO_LARGE');
  const buffers = [];
  let bytes = 0;
  for await (const buffer of request) {
    bytes += buffer.length;
    if (bytes > limit) throw new Error('BODY_TOO_LARGE');
    buffers.push(buffer);
  }
  try { return JSON.parse(Buffer.concat(buffers).toString('utf8')); } catch { throw new Error('INVALID_COMMAND'); }
}

export function localServer({ project, model = {}, dist, hooks }) {
  const token = randomBytes(32).toString('base64url');
  const session = createSession(project, model, hooks);
  const server = createServer({ requestTimeout: 40_000, headersTimeout: 6_000 }, async (request, response) => {
    const host = `127.0.0.1:${server.address().port}`;
    const origin = `http://${host}`;
    if (request.headers.host !== host || request.socket.remoteAddress !== '127.0.0.1' ||
        (request.headers.origin !== undefined && request.headers.origin !== origin)) {
      reply(response, 403, { error: 'LOCAL_ACCESS_REQUIRED' });
      return;
    }
    const path = request.url;
    if (path === '/api/bootstrap' || path?.startsWith('/api/')) {
      const sameSite = request.headers['sec-fetch-site'] === 'same-origin';
      if (sameSite && path === '/api/bootstrap' && request.method === 'GET') {
        reply(response, 200, { token, ...session.capabilities });
        return;
      }
      const supplied = request.headers['x-userx-token'];
      if (!sameSite || request.headers.origin !== origin || typeof supplied !== 'string' || Buffer.byteLength(supplied) !== token.length ||
          !timingSafeEqual(Buffer.from(supplied), Buffer.from(token))) {
        reply(response, 403, { error: 'LOCAL_ACCESS_REQUIRED' });
        return;
      }
      if (request.method !== 'POST' || request.headers['content-type'] !== 'application/json' || !/^\/api\/[a-z]+$/u.test(path)) {
        reply(response, 400, { error: 'INVALID_COMMAND' });
        return;
      }
      try {
        reply(response, 200, await session.command(path.slice(5), await json(request)));
      } catch (error) {
        const code = errors.has(error?.message) ? error.message : 'LOCAL_OPERATION_FAILED';
        reply(response, code === 'BUSY' ? 409 : code === 'BODY_TOO_LARGE' ? 413 : 400, { error: code });
      }
      return;
    }
    if (request.method === 'GET' && (path === '/' || asset.test(path))) {
      try {
        const index = path === '/';
        const file = await readFile(new URL(index ? 'index.html' : path.slice(1), dist));
        reply(response, 200, file, index ? 'text/html; charset=utf-8' : assets.get(path.split('.').at(-1)));
      } catch { reply(response, 404, { error: 'NOT_FOUND' }); }
      return;
    }
    reply(response, 404, { error: 'NOT_FOUND' });
  });
  server.on('close', session.cancel);
  server.on('userx-shutdown', session.cancel);
  return server;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.USERX_PORT ?? 4179);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('INVALID_PORT');
  const dist = new URL('../../apps/local-dashboard/dist/', import.meta.url);
  await readFile(new URL('index.html', dist));
  const server = localServer({ project: traceProject({ unavailable: process.env.USERX_FOUNDER_OBSERVER === 'unavailable' }),
    model: { key: process.env.ANTHROPIC_API_KEY, model: process.env.USERX_ANTHROPIC_MODEL }, dist });
  server.listen(port, '127.0.0.1', () => process.stdout.write(`UserX is ready at http://127.0.0.1:${port}\n`));
  for (const name of ['SIGINT', 'SIGTERM']) process.once(name, () => {
    server.emit('userx-shutdown');
    server.close();
    server.closeAllConnections();
  });
}
