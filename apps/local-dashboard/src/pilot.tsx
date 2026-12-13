import { useEffect, useState } from 'react';
import { command, type Connection } from './author';
import { reasons } from './report';

type Summary = { sessionId: string; objective: string; status: string; persona: string; attempts: number; candidateId: string | null };
type Finding = { code: string; kind: 'observed' | 'hypothesis' | 'reproduced'; description: string; suggestion: string;
  observation: { page: string; numbers: number[]; controls: { label: string; matches: number }[]; recoveryActions?: string[] }; runId: string | null };
type SessionReport = Summary & {
  executionState: string;
  timeline: { event: string; page: string | null; observation: number | null; action: string | null }[];
  findings: Finding[];
  runs: { runId: string; verdict: string; journey: string; evidenceState: string; reason: keyof typeof reasons;
    executionDiagnostic: { action: string; reason: string; step: number | null } | null;
    sources: { ref: string; role: 'ui' | 'saved'; check: string; reason: keyof typeof reasons }[] }[];
  reproduction: string[];
  limitations: string[];
};

const categories = [
  ['observed', 'Direct observations'],
  ['hypothesis', 'Unverified hypotheses'],
  ['reproduced', 'Reproduced in approved tests'],
] as const;
const status = (value: string) => value.toLowerCase().replaceAll('_', ' ');
const timelineLine = ({ event, page, observation, action }: SessionReport['timeline'][number]) =>
  [observation ? 'Observation ' + observation : '', status(event), page, action].filter(Boolean).join(' / ');
const observationLine = ({ page, numbers }: Finding['observation']) =>
  `${page} / ${numbers.length === 1 ? 'observation' : 'observations'} ${numbers.join(', ')}`;
const recoveryLine = (actions: string[]) => actions.length ? 'Recovery was available through ' + actions.join(', ') + '.' : 'No permitted recovery action was available.';
const plain = (value: string) => value.replace(/[\\`*_{}\[\]<>#+!|]/gu, '\\$&');
const lines = (values: string[]) => values.map((value) => '- ' + plain(value)).join('\n');

function markdown(report: SessionReport) {
  return [
    '# UserX testing session', '', plain(report.objective), '',
    lines([`Persona ${report.persona}`, `Exploration ${status(report.status)}`, `Execution ${status(report.executionState)}`,
      `Session ${report.sessionId}`, ...(report.candidateId ? [`Candidate ${report.candidateId}`] : [])]),
    '', '## Exploration journey', '', lines(report.timeline.map(timelineLine)),
    ...categories.flatMap(([kind, title]) => ['', '## ' + title, '', lines(report.findings.filter((finding) => finding.kind === kind)
      .map(({ description, suggestion, observation, runId }) => [kind === 'hypothesis' ? '' : description, observationLine(observation) + '.',
        observation.controls.map(({ label, matches }) => label + ' (' + matches + ' matches)').join(', '),
        observation.recoveryActions && recoveryLine(observation.recoveryActions),
        runId ? 'Run ' + runId + '.' : '', 'Suggested check. ' + suggestion].filter(Boolean).join(' '))) || 'None recorded.']),
    '', '## Evidence from approved runs', '',
    ...report.runs.flatMap((run) => [`${run.verdict} / ${plain(run.runId)}`, '', lines([
      `Execution ${status(run.journey)}`, `Evidence ${status(run.evidenceState)}`, reasons[run.reason] ?? status(run.reason),
      ...(run.executionDiagnostic ? [`Execution diagnostic ${status(run.executionDiagnostic.reason)} / ${run.executionDiagnostic.action}`] : []),
      ...run.sources.map((source) => `${source.role === 'ui' ? 'Refreshed UI' : 'Saved state'} ${source.check}. ${reasons[source.reason] ?? status(source.reason)}`),
    ]), '']),
    ...(!report.runs.length ? ['No approved run is linked to this session.', ''] : []),
    '## Reproduce', '', lines(report.reproduction), '', '## Evidence limits', '', lines(report.limitations), '',
  ].join('\n');
}

function save(report: SessionReport, extension: 'md' | 'json') {
  const content = extension === 'md' ? markdown(report) : JSON.stringify(report, null, 2) + '\n';
  const url = URL.createObjectURL(new Blob([content], { type: extension === 'md' ? 'text/markdown' : 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `userx-session-${report.sessionId.slice(0, 8)}.${extension}`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Findings({ connection, start }: { connection: Connection; start: () => void }) {
  const [sessions, setSessions] = useState<Summary[]>([]);
  const [selected, setSelected] = useState('');
  const [report, setReport] = useState<SessionReport>();
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    setSessions([]);
    setSelected('');
    setReport(undefined);
    setMessage('');
    if (connection.project.discovery) return;
    void command<{ sessions: Summary[] }>(connection, 'testingsessions', {}).then(({ sessions }) => {
      if (active) { setSessions(sessions); setSelected(sessions[0]?.sessionId ?? ''); }
    }).catch((error) => { if (active) setMessage(error.message); });
    return () => { active = false; };
  }, [connection]);
  useEffect(() => {
    let active = true;
    if (selected) void command<SessionReport>(connection, 'sessionreport', { sessionId: selected }).then((result) => {
      if (active) setReport(result);
    }).catch((error) => { if (active) setMessage(error.message); });
    return () => { active = false; };
  }, [connection, selected]);
  return <div className="pilot-page">
    <div className="page-title"><div><h1>Findings</h1><p className="muted">{connection.project.name}</p></div></div>
    {message && <p role="status">{message}</p>}
    {!sessions.length ? <section className="panel empty-state"><h2>No exploration reports yet</h2>
      <p>Start a testing session to record what you saw. Approved outcomes will link to that session.</p>
      <button className="primary-button dark" onClick={start}>Go to testing sessions</button></section> :
      <label>Testing session<select value={selected} onChange={(event) => { setSelected(event.target.value); setReport(undefined); }}>
        {sessions.map((entry) => <option key={entry.sessionId} value={entry.sessionId}>{entry.objective} / {status(entry.status)} / {entry.sessionId.slice(0, 8)}</option>)}
      </select></label>}
    {report && <article className="panel pilot-report" aria-label="Testing session report">
      <header><div><h2>{report.objective}</h2><p className="muted">{report.persona} / {report.attempts} proposals</p></div>
        <div className="author-inline"><button className="secondary-button" onClick={() => save(report, 'md')}>Export Markdown</button>
          <button className="secondary-button" onClick={() => save(report, 'json')}>Export JSON</button>
          <button className="secondary-button" onClick={() => void navigator.clipboard.writeText(markdown(report))
            .then(() => setMessage('Sanitized report copied. Paste it into your coding agent.'))
            .catch(() => setMessage('Clipboard unavailable. Export Markdown to share the report.'))}>Copy for coding agent</button></div></header>
      <dl className="run-metadata"><div><dt>Exploration</dt><dd>{status(report.status)}</dd></div>
        <div><dt>Execution</dt><dd>{status(report.executionState)}</dd></div>
        <div><dt>Business verdict</dt><dd>{report.runs.at(-1)?.verdict ?? 'Awaiting evidence'}</dd></div></dl>
      <details><summary>Exploration journey</summary><ol>{report.timeline.map((entry, index) =>
        <li key={index}>{timelineLine(entry)}</li>)}</ol></details>
      {categories.map(([kind, title]) => <section key={kind}><h3>{title}</h3>
        {report.findings.some((finding) => finding.kind === kind) ? <ul>{report.findings.filter((finding) => finding.kind === kind)
          .map((finding, index) => <li key={index}>
            <strong>{kind === 'hypothesis' ? 'Hypothesis to verify' : finding.description}</strong>
            {kind === 'hypothesis' && <p>{finding.suggestion}</p>}
            <div className="muted">{observationLine(finding.observation)}{finding.runId ? ' / linked run ' + finding.runId.slice(0, 8) : ''}</div>
            {!!finding.observation.controls.length && <ul>{finding.observation.controls.map(({ label, matches }, i) =>
              <li key={i}>{label} / {matches} matching controls</li>)}</ul>}
            {finding.observation.recoveryActions && <p>{recoveryLine(finding.observation.recoveryActions)}</p>}
            {kind !== 'hypothesis' && <p><strong>Suggested check</strong> {finding.suggestion}</p>}
          </li>)}</ul> : <p className="muted">None recorded.</p>}</section>)}
      <section><h3>Evidence from approved runs</h3>
        {report.runs.length ? report.runs.slice().reverse().map((run) => <details key={run.runId} open={run === report.runs.at(-1)}>
          <summary>{run.verdict} / {run.runId.slice(0, 8)}</summary>
          <p>{reasons[run.reason] ?? status(run.reason)}</p>
          {run.executionDiagnostic && <p>Execution diagnostic {status(run.executionDiagnostic.reason)} / {run.executionDiagnostic.action}</p>}
          <ul>{run.sources.map((source) => <li key={source.ref}>{source.role === 'ui' ? 'Refreshed UI' : 'Saved state'} / {source.check}
            {' / '}{reasons[source.reason] ?? status(source.reason)}</li>)}</ul>
          {!run.sources.length && <p>No source assessments were recorded.</p>}
        </details>) : <p>No approved run is linked to this session.</p>}</section>
      <section><h3>Reproduce</h3><ol>{report.reproduction.map((step) => <li key={step}>{step}</li>)}</ol></section>
      <details><summary>Evidence limits</summary><ul>{report.limitations.map((limit) => <li key={limit}>{limit}</li>)}</ul></details>
    </article>}
  </div>;
}

export function ConnectionSettings({ connection }: { connection: Connection }) {
  const [state, setState] = useState<{ enabled: boolean; lastSeen: string | null }>();
  const [error, setError] = useState('');
  const refresh = () => {
    setError('');
    void command<{ enabled: boolean; lastSeen: string | null }>(connection, 'externalstate', {}).then(setState)
      .catch(() => setError('UserX could not check the agent connection. Confirm the UserX launcher is still running.'));
  };
  useEffect(() => { if (!connection.project.discovery) refresh(); }, [connection]);
  const launch = `powershell -NoProfile -ExecutionPolicy Bypass -File .\\Start-UserX.ps1 -Connect -Port ${window.location.port || '4179'}`;
  return <div className="pilot-page">
    <div className="page-title"><h1>Settings</h1></div>
    <section className="panel pilot-report"><h2>Agent connection</h2>
      {connection.project.discovery ? <p>Finish the application configuration before sharing a session with Codex.</p> :
        <><p role="status">{error || (state?.lastSeen ? 'Agent last contacted this project at ' + new Date(state.lastSeen).toLocaleTimeString() :
          state?.enabled ? 'Project can connect. No agent activity yet.' : state ? 'Agent sharing is off for this project.' : 'Checking connection')}</p>
          <button className="secondary-button" onClick={refresh}>Refresh agent status</button>
          <p>From this checkout, connect Codex in a second PowerShell window.</p><pre>{launch}</pre>
          <p>After connecting, open Testing sessions, review the context, and choose Share. Enable agent access in the application permissions if sharing is off.</p></>}
      <details><summary>If Codex cannot connect</summary>
        <ol><li>Keep the UserX launcher running.</li><li>Run <code>codex login status</code> to check sign-in.</li>
          <li>Use the connection command printed by the same launcher. In Codex, <code>/mcp</code> lists available servers.</li></ol></details>
    </section>
  </div>;
}
