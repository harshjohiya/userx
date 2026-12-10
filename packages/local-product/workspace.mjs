import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, realpath, rename, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';

const initial = () => ({ schemaVersion: 1, projects: [] });
const project = () => ({ revisions: [], reports: [], journeys: [] });
const limit = 4 * 1024 * 1024;

export async function openWorkspace(file) {
  if (!file) return loadWorkspace();
  file = resolve(file);
  await mkdir(dirname(file), { recursive: true });
  const directory = await realpath(dirname(file));
  file = join(directory, basename(file));
  try { file = await realpath(file); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  const lock = `${file}.lock`;
  let handle;
  try {
    handle = await open(lock, 'wx', 0o600);
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error('WORKSPACE_LOCKED');
    throw error;
  }
  try {
    try { await handle.writeFile(`${process.pid}\n`); } finally { await handle.close(); }
    return await loadWorkspace(file, () => rm(lock));
  } catch (error) {
    await rm(lock);
    throw error;
  }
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
        !Array.isArray(entry.journeys) || entry.journeys.length > 60) throw new Error('INVALID_WORKSPACE');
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
