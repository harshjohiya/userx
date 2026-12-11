import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, realpath, rename, rm, stat, writeFile } from 'node:fs/promises';
import { hostname } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';

const initial = () => ({ schemaVersion: 1, projects: [] });
const project = () => ({ revisions: [], reports: [], journeys: [], candidates: [], explorations: [] });
const limit = 4 * 1024 * 1024;

export async function openWorkspace(file) {
  if (!file) return loadWorkspace();
  file = resolve(file);
  await mkdir(dirname(file), { recursive: true });
  const directory = await realpath(dirname(file));
  file = join(directory, basename(file));
  try { file = await realpath(file); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  const lock = `${file}.lock`;
  // The OS releases this transaction on process exit. All current openers hold it
  // across PID validation and lock removal so only one can reclaim a dead owner.
  const { DatabaseSync } = await import('node:sqlite');
  const guard = new DatabaseSync(`${lock}.guard`);
  let owned = false;
  const unlock = async () => {
    try { if (owned) await rm(lock); }
    finally { guard.close(); }
  };
  try {
    try { guard.exec('BEGIN IMMEDIATE'); }
    catch (error) { if (error.errcode === 5) throw new Error('WORKSPACE_LOCKED'); throw error; }
    let handle;
    try { handle = await open(lock, 'wx', 0o600); }
    catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if (!await deadLocalOwner(lock)) throw new Error('WORKSPACE_LOCKED');
      // Only the marker is removed. Older UserX versions still use exclusive creation.
      await rm(lock);
      try { handle = await open(lock, 'wx', 0o600); }
      catch (error) { if (error.code === 'EEXIST') throw new Error('WORKSPACE_LOCKED'); throw error; }
    }
    owned = true;
    try { await handle.writeFile(`${process.pid} ${hostname()}\n`); } finally { await handle.close(); }
    return await loadWorkspace(file, unlock);
  } catch (error) {
    await unlock();
    throw error;
  }
}

async function deadLocalOwner(lock) {
  try {
    // Only local workspaces are supported. Leave unknown or foreign markers alone.
    if (lock.startsWith('\\\\') || (await stat(lock)).size > 512) return false;
    const owner = /^(\d+)(?: ([^\s]+))?\r?\n$/u.exec(await readFile(lock, 'utf8'));
    const pid = Number(owner?.[1]);
    if (!Number.isInteger(pid) || pid < 1 || pid > 2_147_483_647 || owner[2] && owner[2] !== hostname()) return false;
    process.kill(pid, 0);
    return false;
  } catch (error) { return error.code === 'ESRCH'; }
}

async function loadWorkspace(file, unlock) {
  let data = initial();
  if (file) {
    try {
      if ((await stat(file)).size > limit) throw new Error('INVALID_WORKSPACE');
      data = JSON.parse(await readFile(file, 'utf8'));
    } catch (error) { if (error.code !== 'ENOENT') throw new Error('INVALID_WORKSPACE'); }
  }
  if (!data || data.schemaVersion !== 1 || !Array.isArray(data.projects) || data.projects.length > 24) throw new Error('INVALID_WORKSPACE');
  const ids = new Set();
  for (const entry of data.projects) {
    if (!entry?.settings || typeof entry.settings.id !== 'string' || ids.has(entry.settings.id) ||
        !Array.isArray(entry.revisions) || entry.revisions.length > 100 || !Array.isArray(entry.reports) || entry.reports.length > 60 ||
        !Array.isArray(entry.journeys) || entry.journeys.length > 60 ||
        (entry.candidates !== undefined && (!Array.isArray(entry.candidates) || entry.candidates.length > 60)) ||
        (entry.registrations !== undefined && (!Array.isArray(entry.registrations) || entry.registrations.length > 30)) ||
        (entry.explorations !== undefined && (!Array.isArray(entry.explorations) || entry.explorations.length > 68))) throw new Error('INVALID_WORKSPACE');
    ids.add(entry.settings.id);
  }
  let writes = Promise.resolve();
  let closing;
  return {
    close() {
      return closing ??= writes.then(unlock);
    },
    settings: () => data.projects.map((entry) => structuredClone(entry.settings)),
    read: (id) => structuredClone(data.projects.find((entry) => entry.settings.id === id) ?? project()),
    update(id, settings, operation) {
      if (closing) return Promise.reject(new Error('WORKSPACE_CLOSED'));
      const pending = writes.then(async () => {
        const next = structuredClone(data);
        let entry = next.projects.find((value) => value.settings.id === id);
        if (!entry) {
          if (next.projects.length >= 24) throw new Error('PROJECT_LIMIT');
          entry = project();
          next.projects.push(entry);
        }
        entry.settings = structuredClone(settings);
        const result = operation(entry);
        if (file) {
          const content = JSON.stringify(next, null, 2);
          if (Buffer.byteLength(content) > limit) throw new Error('WORKSPACE_FULL');
          const temp = `${file}.${randomUUID()}.tmp`;
          try {
            await writeFile(temp, content, { flag: 'wx', mode: 0o600 });
            await rename(temp, file);
          } finally { await rm(temp, { force: true }); }
        }
        data = next;
        return result;
      });
      writes = pending.catch(() => {});
      return pending;
    },
  };
}
