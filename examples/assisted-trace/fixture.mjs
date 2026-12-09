import { randomInt, randomUUID } from 'node:crypto';

const api = 'http://127.0.0.1:18771';
const ui = 'http://localhost:5173';
const trusted = { status: 'ok', authorized: true, independentOfAction: true, scoped: true, fresh: true, complete: true };

function syntheticAudio() {
  const count = 16_000;
  const frequency = randomInt(300, 650);
  const buffer = Buffer.alloc(44 + count * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(16_000, 24);
  buffer.writeUInt32LE(32_000, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(count * 2, 40);
  for (let i = 0; i < count; i++) buffer.writeInt16LE(Math.round(2000 * Math.sin(2 * Math.PI * i * frequency / count)), 44 + i * 2);
  return { name: 'synthetic.wav', mimeType: 'audio/wav', buffer };
}

async function signIn(email, signal) {
  const password = process.env.TRACE_FOUNDER_PASSWORD;
  if (!password) throw new Error('LOCAL_FIXTURE_REQUIRED');
  const response = await fetch(`${api}/auth/v1/token?grant_type=password`, { method: 'POST', redirect: 'error', signal,
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  if (!response.ok) throw new Error('LOCAL_FIXTURE_REQUIRED');
  return response.json();
}

async function setup(phase, signal) {
  const email = `founder+${randomUUID()}@example.test`;
  const browserToken = await signIn(email, signal);
  const observerToken = phase === 'execution' ? await signIn(email, signal) : browserToken;
  const read = (path, signal) => fetch(`${api}${path}`, { signal, redirect: 'error', cache: 'no-store',
    headers: { Authorization: `Bearer ${observerToken.access_token}` } });
  // Provision the synthetic account before browser discovery or execution starts.
  const start = await read('/meetings', signal);
  if (!start.ok || (await start.json()).count !== 0) throw new Error('LOCAL_FIXTURE_REQUIRED');
  const browserSession = { ...browserToken, expires_at: Math.floor(Date.now() / 1000) + browserToken.expires_in };
  return { readyHeading: 'Upload a meeting recording', subject: observerToken.user.id, read,
    storageState: { cookies: [], origins: [{ origin: ui,
      localStorage: [{ name: 'sb-127-auth-token', value: JSON.stringify(browserSession) }] }] },
    ...(phase === 'execution' ? { assets: { 'sample-audio': syntheticAudio() } } : {}) };
}

async function meetingList(page) {
  const fresh = page.waitForResponse((response) => response.url() === `${api}/meetings` && response.request().method() === 'GET');
  await page.goto(`${ui}/meetings`, { waitUntil: 'domcontentloaded' });
  if (!(await fresh).ok()) return { status: 'unavailable' };
  const rows = page.locator('a[href^="/meetings/"]');
  const empty = page.getByText('No meetings match this filter.', { exact: true });
  await rows.first().or(empty).first().waitFor({ state: 'visible' });
  const captured = await rows.evaluateAll((nodes) => nodes.map((node) => node.querySelector('.font-semibold')?.innerText?.trim()));
  if (captured.some((name) => typeof name !== 'string')) return { status: 'malformed' };
  return { ...trusted, refreshed: true, records: captured.map((title) => ({ title })) };
}

function unavailable(response) {
  return { status: [401, 403].includes(response.status) ? 'unauthorized' : 'unavailable' };
}

async function savedMeeting({ read, subject }, signal) {
  const list = await read('/meetings', signal);
  if (!list.ok) return unavailable(list);
  const body = await list.json();
  if (!Array.isArray(body.meetings) || body.count !== body.meetings.length) return { status: 'malformed' };
  const records = [];
  for (const row of body.meetings) {
    if (!/^meeting_[a-f0-9]{8}$/u.test(row?.meeting_id) || typeof row.title !== 'string') return { status: 'malformed' };
    const path = `/meetings/${row.meeting_id}`;
    const [extraction, transcript] = await Promise.all([read(`${path}/extraction`, signal), read(`${path}/transcript`, signal)]);
    if (![200, 404].includes(extraction.status)) return unavailable(extraction);
    if (![200, 404].includes(transcript.status)) return unavailable(transcript);
    const saved = extraction.ok ? await extraction.json() : null;
    const audio = transcript.ok ? await transcript.json() : null;
    records.push({ title: row.title, extraction: saved?.meeting_id === row.meeting_id,
      transcript: audio?.meeting_id === row.meeting_id && Array.isArray(audio.segments) && audio.segments.length > 0,
      ownership: saved?.user_id === subject && audio?.user_id === subject,
      summary: saved?.summary === 'Synthetic release review.' });
  }
  return { ...trusted, records };
}

export default { setup, ui: { 'meeting-list': meetingList }, saved: { 'saved-meeting': savedMeeting } };
