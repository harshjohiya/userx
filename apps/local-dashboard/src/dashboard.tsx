import { ConnectionSettings, Findings } from './pilot';
import { GenericRegistration } from './generic-registration';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { executionReasons, parseExecutionDiagnostic, type ExecutionDiagnostic } from './execution';
import { Author, command, type Connection, type ProjectSettings } from './author';
import { ConnectApplication, DiscoveryStudio, RegisteredAgent } from './discovery';
import { comparisonIdentity, MAX_REPORT_BYTES, parseLabels, parseReport, reasons, type Labels, type Report, type SourceRef, type Verdict } from './report';

type Run = { index: number; report: Report };
type FieldDiagnostic = { ref: string; field: string; label: string };
type RunDiagnostic = { fields: FieldDiagnostic[]; execution?: ExecutionDiagnostic };
const emptyLabels: Labels = { project: 'Local project', workflows: new Map() };
const verdictOptions = ['PASS', 'FAIL', 'INCONCLUSIVE'] as const;
const runLimit = 250;

const readable = (value: string) => value.toLowerCase().replaceAll('_', ' ').replace(/^./u, (first) => first.toUpperCase());
const workflowName = (id: string) => readable(id.replaceAll('-', ' '));
const labelFor = (labels: Labels, report: Report, ref: SourceRef) =>
  labels.workflows.get(report.workflowId)?.get(report.metadata?.contractBinding ?? report.metadata?.contractRevision ?? '')?.get(ref) ?? ref;
const dateTime = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC' });
const timeFor = ({ index, report }: Run) => report.metadata ? `${dateTime.format(new Date(report.metadata.recordedAt))} UTC` : `Import ${index}`;
const runLabel = (run: Run) => `Run ${run.index}`;
const laterThan = (next: Run, previous: Run) => next.report.metadata && previous.report.metadata
  ? next.report.metadata.recordedAt > previous.report.metadata.recordedAt : next.index > previous.index;

function Badge({ value }: { value: string }) {
  const tone = value === 'PASS' || value === 'MATCH' ? 'positive' : value === 'FAIL' || value === 'MISMATCH' ? 'negative' : 'caution';
  return <span className={`badge ${tone}`}><span className="dot" />{value}</span>;
}

function RunDetails({ run, labels, diagnostic }: { run: Run; labels: Labels; diagnostic?: RunDiagnostic }) {
  const { report } = run;
  const fields = diagnostic?.fields ?? [];
  const execution = ['FAILED', 'TIMED_OUT'].includes(report.journey) ? diagnostic?.execution : undefined;
  const assessments = new Map(report.decision.assessments.map((source) => [source.ref, source]));
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `userx-run-${run.index}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <section className="panel details" aria-labelledby="detail-title">
    <div className="panel-heading">
      <div><p className="muted detail-kicker">{runLabel(run)} · {timeFor(run)}</p><h2 id="detail-title">{workflowName(report.workflowId)}</h2></div>
      <div className="author-inline"><Badge value={report.decision.verdict} /><button className="secondary-button" onClick={download}>Save report</button></div>
    </div>
    <dl className="run-metadata">
      <div><dt>Execution</dt><dd>{readable(report.journey)}</dd></div>
      <div><dt>Business journey</dt><dd>{readable(report.decision.journey)}</dd></div>
      <div><dt>CLI</dt><dd>{report.metadata?.cliVersion ?? 'Unrecorded'}</dd></div>
      <div><dt>SDK</dt><dd>{report.metadata?.sdkVersion ?? 'Unrecorded'}</dd></div>
      <div><dt>Contract revision</dt><dd>{report.metadata?.contractRevision ?? 'Unknown'}</dd></div>
      {report.configuration !== 'VALID' && <div><dt>Configuration</dt><dd>{readable(report.configuration)}</dd></div>}
    </dl>
    <div className="diagnosis" data-tone={report.decision.verdict.toLowerCase()}>
      <h3>{report.decision.source ? labelFor(labels, report, report.decision.source) : 'Diagnostic'}</h3>
      <p>{reasons[report.decision.reason]}</p>
      <code>{report.decision.reason}</code>
      {execution && <div>
        <h4>{execution.step === null ? readable(execution.action.replaceAll('-', ' ')) : 'Step ' + execution.step + ' ? ' + execution.action}</h4>
        <p>{executionReasons[execution.reason]}</p>
        <code>{execution.reason}</code>
      </div>}
    </div>
    <div className="evidence-heading"><h3>Evidence sources</h3><span>{report.collection.length} sources</span></div>
    {report.collection.length ? <div className="scroll-table"><table className="evidence-table">
      <thead><tr><th>Source</th><th>Collection</th><th>Assessment</th></tr></thead>
      <tbody>{report.collection.map(({ ref, status }) => {
        const assessment = assessments.get(ref);
        return <tr key={ref}>
          <td><strong>{labelFor(labels, report, ref)}</strong><small>{ref}{assessment ? ` · ${assessment.role === 'ui' ? 'UI' : 'Saved state'}` : ''}</small></td>
          <td className="collection-status">{readable(status)}</td>
          <td>{assessment ? <><Badge value={assessment.check} /><code className="source-reason" title={reasons[assessment.reason]}>{assessment.reason}</code>
            {fields.filter((field) => field.ref === ref).map(({ field, label }) => <small key={field}>Field {label} ({field})</small>)}</> : <span className="muted">—</span>}</td>
        </tr>;
      })}</tbody>
    </table></div> : <p className="empty-evidence">No evidence was collected for this run.</p>}
  </section>;
}

function Projects({ connection, select }: { connection: Connection; select: (id: string, available?: Connection) => Promise<void> }) {
  const [editing, setEditing] = useState<ProjectSettings>();
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const current = connection.projects?.find(({ id }) => id === connection.project.id);
  const profiles = connection.profiles ?? [];
  const profile = profiles.find(({ id }) => id === editing?.profileId);
  const go = async (id: string, options?: Connection) => {
    setError(''); setPending(true);
    try { await select(id, options); } catch (error) { setError(error instanceof Error ? error.message : 'Project unavailable'); }
    finally { setPending(false); }
  };
  return <div className="evidence-editor">
    <label>Project<select value={connection.project.id} disabled={pending} onChange={(event) => void go(event.target.value)}>
      {connection.projects?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </select></label>
    <ConnectApplication connection={connection} select={select} />
    <details open={!connection.startAtProjects}><summary>Advanced project options</summary><div className="author-inline">
      <button className="secondary-button" disabled={pending || !profiles.length} onClick={() => {
        const first = profiles[0];
        setEditing({ id: '', name: '', profileId: first.id, url: first.url }); setAdding(true);
      }}>Add project</button>
      <button className="secondary-button" disabled={pending || !current || Boolean(current.boundaries)} onClick={() => {
        setEditing(current && { ...current }); setAdding(false);
      }}>Edit project</button>
    </div>
    {editing && <div className="review-box">
      {adding && <label>Project ID<input value={editing.id} onChange={(event) => setEditing({ ...editing, id: event.target.value })} /></label>}
      <label>Project name<input value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} /></label>
      <label>Trusted integration<select value={editing.profileId ?? ''} disabled={!adding} onChange={(event) => {
        const next = profiles.find(({ id }) => id === event.target.value);
        if (next) setEditing({ ...editing, profileId: next.id, url: next.url });
      }}>{profiles.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label>Approved start URL<select value={editing.url} onChange={(event) => setEditing({ ...editing, url: event.target.value })}>
        {profile?.pages.map((path) => <option key={path}>{profile.origin + path}</option>)}
      </select></label>
      <p className="muted">A developer registers the permitted routes, synthetic fixtures and independent evidence readers in local code.</p>
      <button className="primary-button dark" disabled={pending || !editing.id || !editing.name} onClick={() => {
        setPending(true);
        setError('');
        void command<Connection>(connection, 'configure', editing).then((configured) => go(editing.id, configured))
          .catch((error: Error) => { setPending(false); setError(error.message); });
      }}>Save project settings</button>
      <button className="secondary-button" onClick={() => setEditing(undefined)}>Close settings</button>
    </div>}
    </details>
    {error && <p className="author-error" role="alert">{error}</p>}
  </div>;
}

function ComparisonValue({ run, id }: { run: Run; id: SourceRef }) {
  const collection = run.report.collection.find(({ ref }) => ref === id);
  const assessment = run.report.decision.assessments.find(({ ref }) => ref === id);
  if (!collection) return <span className="muted">Source absent</span>;
  return <div className="comparison-value">
    {assessment && <Badge value={assessment.check} />}
    <small>{readable(collection.status)}</small>
    {assessment && <code title={reasons[assessment.reason]}>{assessment.reason}</code>}
  </div>;
}

function Comparison({ runs, labels }: { runs: Run[]; labels: Labels }) {
  const [firstId, setFirstId] = useState<number>();
  const [secondId, setSecondId] = useState<number>();
  // Prefer a reported failure with an observed later pass on the same workflow.
  const defaultFirst = runs.find((a) => a.report.decision.verdict === 'FAIL' && runs.some((b) =>
    b.report.workflowId === a.report.workflowId && b.report.decision.verdict === 'PASS' && laterThan(b, a)))
    ?? runs.find((a) => runs.some((b) => b !== a && b.report.workflowId === a.report.workflowId));
  const first = runs.find((candidate) => candidate.index === firstId) ?? defaultFirst;
  const matches = runs.filter((candidate) => candidate.report.workflowId === first?.report.workflowId && candidate !== first);
  const second = matches.find((candidate) => candidate.index === secondId)
    ?? matches.find((candidate) => first && comparisonIdentity(first.report, candidate.report) === 'compatible' &&
      laterThan(candidate, first) && candidate.report.decision.verdict === 'PASS')
    ?? matches.find((candidate) => first && laterThan(candidate, first) && candidate.report.decision.verdict === 'PASS') ?? matches[0];
  if (!first || !second) return <section className="panel empty-state"><h2>Compare outcomes</h2><p>Import at least two reports for the same workflow.</p></section>;

  const sources = [...new Set([...first.report.collection, ...second.report.collection].map(({ ref }) => ref))];
  const identity = comparisonIdentity(first.report, second.report);
  const option = (run: Run) => `${runLabel(run)} · ${workflowName(run.report.workflowId)} · ${run.report.decision.verdict}`;
  return <section className="panel comparison" aria-labelledby="compare-title">
    <div className="panel-heading"><div><h2 id="compare-title">Compare outcomes</h2><p className="muted">{workflowName(first.report.workflowId)}</p></div></div>
    <div className="compare-controls">
      <div><label htmlFor="reference-run">Reference run</label><select id="reference-run" value={first.index} onChange={(e) => { setFirstId(Number(e.target.value)); setSecondId(undefined); }}>
        {runs.filter((a) => runs.some((b) => b !== a && b.report.workflowId === a.report.workflowId)).map((run) => <option key={run.index} value={run.index}>{option(run)}</option>)}
      </select><Badge value={first.report.decision.verdict} /><span className="muted">{readable(first.report.journey)} · {timeFor(first)}</span></div>
      <div><label htmlFor="comparison-run">Comparison run</label><select id="comparison-run" value={second.index} onChange={(e) => setSecondId(Number(e.target.value))}>
        {matches.map((run) => <option key={run.index} value={run.index}>{option(run)}</option>)}
      </select><Badge value={second.report.decision.verdict} /><span className="muted">{readable(second.report.journey)} · {timeFor(second)}</span></div>
    </div>
    <p className="comparison-hint" role="note">{identity === 'compatible' ? `Contract revision ${first.report.metadata?.contractRevision} matches. Sources align by declaration position.`
      : identity === 'different' ? 'Different evidence contracts. Source alignment is unavailable.'
        : 'Unknown contract identity. Source alignment is unavailable.'}</p>
    {identity === 'compatible' && <div className="scroll-table"><table className="comparison-table">
      <thead><tr><th>Evidence source</th><th>{runLabel(first)}</th><th>{runLabel(second)}</th></tr></thead>
      <tbody>{sources.map((ref) => <tr key={ref}>
        <td><strong>{labelFor(labels, first.report, ref)}</strong><small>{ref}</small></td>
        <td><ComparisonValue run={first} id={ref} /></td><td><ComparisonValue run={second} id={ref} /></td>
      </tr>)}</tbody>
    </table></div>}
  </section>;
}

export function Dashboard() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [labels, setLabels] = useState<Labels>(emptyLabels);
  const [workflow, setWorkflow] = useState('');
  const [verdict, setVerdict] = useState<Verdict | ''>('');
  const [selected, setSelected] = useState<number>();
  const [view, setView] = useState<'history' | 'compare' | 'author' | 'agent' | 'external' | 'projects' | 'findings' | 'settings'>('history');
  const [showGeneric, setShowGeneric] = useState(false);
  const [connection, setConnection] = useState<Connection>();
  const [runDiagnostics, setRunDiagnostics] = useState(new Map<string, RunDiagnostic>());
  const [message, setMessage] = useState('');
  const [importing, setImporting] = useState(false);
  const reportPicker = useRef<HTMLInputElement>(null);
  const labelPicker = useRef<HTMLInputElement>(null);
  const lastLabels = useRef('');
  const projectEpoch = useRef(0);
  const activeWorkflow = useRef<string | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/bootstrap', { signal: controller.signal }).then(async (response) => {
      if (!response.ok || !response.headers.get('content-type')?.startsWith('application/json')) return;
      const data = await response.json() as Connection;
      if (data.token && data.project) {
        activeWorkflow.current = data.project.workflowId; setConnection(data); setView(data.startAtProjects ? 'projects' : data.externalEnabled ? 'external' : 'author');
      }
    }).catch(() => {});
    return () => controller.abort();
  }, []);

  const receiveRuns = useCallback((incoming: unknown[], localLabels: unknown, diagnostics: unknown) => {
    const serialized = JSON.stringify(localLabels);
    if (serialized !== lastLabels.current) {
      try { setLabels(parseLabels(serialized)); lastLabels.current = serialized; } catch { /* keep the last validated map */ }
    }
    if (!incoming.length) return;
    if (Array.isArray(diagnostics)) setRunDiagnostics(new Map(diagnostics.filter((entry) => typeof entry?.runId === 'string' && Array.isArray(entry.fields))
      .map(({ runId, fields, execution }) => [runId, {
        fields: fields.filter((item: FieldDiagnostic) => /^source-\d+$/u.test(item?.ref) &&
          /^field-\d+$/u.test(item.field) && /^[a-z][a-z0-9-]{0,63}$/u.test(item.label)),
        execution: parseExecutionDiagnostic(execution),
      }])));
    setRuns((current) => {
      const seen = new Set(current.map(({ report }) => report.metadata?.runId));
      const next = [...current];
      for (const value of incoming) {
        try {
          const report = parseReport(JSON.stringify(value));
          if (report.workflowId !== activeWorkflow.current) continue;
          if (!report.metadata || seen.has(report.metadata.runId) || next.length >= runLimit) continue;
          seen.add(report.metadata.runId);
          next.push({ index: next.length + 1, report });
        } catch { /* local reports use the same validation boundary as file imports */ }
      }
      return next.length === current.length ? current : next;
    });
  }, []);

  async function selectProject(id: string, available = connection) {
    if (!available) return;
    const selected = await command<Pick<Connection, 'project' | 'model'>>(available, 'project', {}, id);
    projectEpoch.current++;
    activeWorkflow.current = selected.project.workflowId;
    setRuns([]); setSelected(undefined); setWorkflow(''); setVerdict(''); setMessage(''); setRunDiagnostics(new Map());
    lastLabels.current = '';
    setLabels({ ...emptyLabels, project: selected.project.name });
    setConnection({ ...available, ...selected });
    setView((current) => selected.project.discovery ? 'agent' : selected.project.generic || current === 'external' ? 'external' : 'author');
  }

  async function importReports(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length) return;
    const epoch = projectEpoch.current;
    setImporting(true);
    const records = [...runs];
    const existing = new Set(runs.flatMap(({ report }) => report.metadata ? [report.metadata.runId] : []));
    let rejected = 0;
    let duplicate = 0;
    for (const file of files) {
      if (records.length >= runLimit || file.size > MAX_REPORT_BYTES) { rejected++; continue; }
      try {
        const report = parseReport(await file.text());
        if (connection && report.workflowId !== connection.project.workflowId) { rejected++; continue; }
        if (report.metadata && existing.has(report.metadata.runId)) { duplicate++; continue; }
        if (report.metadata) existing.add(report.metadata.runId);
        records.push({ index: records.length + 1, report });
      } catch {
        rejected++;
      }
    }
    if (epoch !== projectEpoch.current) { setImporting(false); return; }
    const added = records.length - runs.length;
    setRuns(records);
    if (added) { setSelected(records.at(-1)?.index); setWorkflow(''); setVerdict(''); setView('history'); }
    setMessage([`Imported ${added} ${added === 1 ? 'report' : 'reports'}.`,
      rejected && `${rejected} rejected by schema or size limits.`, duplicate && `${duplicate} already imported.`].filter(Boolean).join(' '));
    setImporting(false);
  }

  async function importLabels(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const epoch = projectEpoch.current;
    try {
      if (file.size > MAX_REPORT_BYTES) throw new Error('INVALID_LABELS');
      const labels = parseLabels(await file.text());
      if (epoch !== projectEpoch.current) return;
      setLabels(labels);
      setMessage('Local project and source labels loaded.');
    } catch {
      setMessage('Label mapping rejected.');
    }
  }

  const workflows = new Map<string, number>();
  for (const { report } of runs) workflows.set(report.workflowId, (workflows.get(report.workflowId) ?? 0) + 1);
  const scoped = runs.filter(({ report }) => !workflow || report.workflowId === workflow);
  const visible = scoped.filter(({ report }) => !verdict || report.decision.verdict === verdict).slice().reverse();
  const current = visible.find(({ index }) => index === selected) ?? visible[0];
  const sessionView = connection?.project.discovery ? 'agent' : connection?.project.adaptive ? 'external' : 'author';
  const historyView = view === 'history' || view === 'compare';
  const testing = view === 'author' || view === 'agent' || view === 'external';
  const importButton = (className = 'primary-button') => <button className={className} onClick={() => reportPicker.current?.click()} disabled={importing}>Import reports</button>;

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#main-content" aria-label="UserX local dashboard"><span className="brand-mark">U<span>×</span></span><strong>UserX</strong></a>
      <span className="top-divider" /><span className="product-name">Local dashboard</span>
      <div className="top-actions"><span className="local-indicator"><span className="dot" />Local session</span>{importButton()}</div>
      <input type="file" data-testid="report-input" ref={reportPicker} accept=".json,application/json" multiple hidden onChange={importReports} />
      <input type="file" data-testid="labels-input" ref={labelPicker} accept=".json,application/json" hidden onChange={importLabels} />
    </header>
    <aside className="sidebar" aria-label="Project navigation">
      <div className="project"><span className="project-label">Project</span><div className="project-name"><span className="project-icon">{labels.project.slice(0, 1).toUpperCase()}</span>{labels.project}</div></div>
      <nav className="navigation" aria-label="Dashboard views">
        {connection && <>
          <button aria-current={view === 'projects' ? 'page' : undefined} onClick={() => setView('projects')}>Projects</button>
          <button aria-current={testing ? 'page' : undefined} onClick={() => setView(sessionView)}>Testing sessions</button>
          <button aria-current={view === 'findings' ? 'page' : undefined} onClick={() => setView('findings')}>Findings</button>
        </>}
        <button aria-current={view === 'history' ? 'page' : undefined} onClick={() => setView('history')}>Run history</button>
        {connection && <button aria-current={view === 'settings' ? 'page' : undefined} onClick={() => setView('settings')}>Settings</button>}
      </nav>
      <details className="pilot-secondary" open={!connection?.startAtProjects}><summary>Workflow tools</summary>
      <nav className="navigation" aria-label="Workflow tools">
        {connection && <button aria-current={view === 'author' ? 'page' : undefined} onClick={() => setView('author')}>
          <span className="nav-symbol">＋</span>Author a workflow</button>}
        {connection && <button aria-current={view === 'agent' ? 'page' : undefined} onClick={() => setView('agent')}>
          <span className="nav-symbol" aria-hidden="true">⌕</span>Testing agent</button>}
        {connection && !connection.project.discovery && <button aria-current={view === 'external' ? 'page' : undefined}
          onClick={() => setView('external')}>External AI Agent</button>}
        <button aria-current={view === 'compare' ? 'page' : undefined} onClick={() => setView('compare')}><span className="nav-symbol">⇄</span>Compare runs</button>
      </nav>
      </details>
      <div className="workflow-navigation"><p>Workflows</p>
        <button aria-pressed={!workflow} onClick={() => { setWorkflow(''); setVerdict(''); }}><span>All workflows</span><span>{runs.length}</span></button>
        {[...workflows].map(([id, count]) => <button aria-pressed={workflow === id} key={id} onClick={() => { setWorkflow(id); setVerdict(''); }}><span>{workflowName(id)}</span><span>{count}</span></button>)}
      </div>
      <button className="label-button" onClick={() => labelPicker.current?.click()}>Load project labels</button>
    </aside>
    <main id="main-content">
      {connection && view === 'projects' && <div className="pilot-page">
        <div className="page-title"><div><h1>Projects</h1><p className="muted">Choose an isolated application and one outcome to test.</p></div></div>
        <section className="panel pilot-report">
          <Projects connection={connection} select={selectProject} />
          <button className="primary-button dark" onClick={() => setView(sessionView)}>Continue with this project</button>
        </section>
        <section className="panel pilot-report"><h2>Your first test</h2><ol>
          <li>Connect an isolated local or staging app. Give the test a goal such as creating one synthetic task.</li>
          <li>Review routes discovery proposes. Approve only reads you understand, then save the permissions and evidence checks.</li>
          <li>Connect Codex from Settings, share the reviewed context and start a testing session.</li>
          <li>Review a proposed journey, approve a fresh run and open Findings for the verdict and reproduction steps.</li>
        </ol><p className="muted">Use the included Adaptive Tasks project to practice when the launcher starts the demo.</p></section>
      </div>}
      {connection && view === 'findings' && <Findings key={connection.project.id} connection={connection} start={() => setView(sessionView)} />}
      {connection && view === 'settings' && <ConnectionSettings key={connection.project.id} connection={connection} />}
      {connection?.project.generic && view === 'external' && <details className="generic-settings"
        onToggle={(event) => setShowGeneric(event.currentTarget.open)}>
        <summary>Manage application permissions</summary>
        {showGeneric && <GenericRegistration key={connection.project.id} connection={connection} select={selectProject} />}
      </details>}
      {connection && <div hidden={view !== 'author' && view !== 'external' && !(view === 'agent' && connection.project.discovery)}>{connection.project.discovery ?
        <DiscoveryStudio key={connection.project.id} connection={connection} select={selectProject}
          projectEditor={<Projects connection={connection} select={selectProject} />} /> :
        <Author key={JSON.stringify([connection.project.id, connection.project.name, connection.project.url])}
        connection={connection} onReports={receiveRuns} externalMode={view === 'external'}
        projectEditor={connection.projects?.length ? <Projects connection={connection} select={selectProject} /> : undefined}
        viewResults={() => { setSelected(undefined); setWorkflow(''); setVerdict(''); setView('history'); }} />}</div>}
      {connection && !connection.project.discovery && view === 'agent' && <RegisteredAgent key={connection.project.id} connection={connection}
        active={view === 'agent'} author={() => setView('author')}
        projectEditor={connection.projects?.length ? <Projects connection={connection} select={selectProject} /> : null} />}
      <div hidden={!historyView}>
      <div className="page-title"><div><p className="eyebrow">{labels.project}</p><h1>Workflow outcomes</h1><p className="muted trust-note">
        {connection ? 'Local workspace history · Imported reports stay in this tab and are unverified' : 'Imported reports · Unverified · Kept in this tab'}
      </p></div></div>
      {message && <p className="import-status" role="status">{message}</p>}
      <div className="metrics" aria-label="Verdict counts">
        {verdictOptions.map((value) => <div className="metric" key={value} data-tone={value.toLowerCase()}>
          <div className="metric-label"><span className="dot" />{readable(value)}</div>
          <strong data-testid={`count-${value}`}>{scoped.filter(({ report }) => report.decision.verdict === value).length}</strong>
        </div>)}
      </div>

      {view === 'compare' ? <Comparison key={workflow} runs={scoped} labels={labels} />
        : runs.length ? <div className="history-grid">
          <section className="panel history" aria-labelledby="history-title">
            <div className="panel-heading"><div><h2 id="history-title">Run history</h2><p className="muted">
              {scoped.length} {connection ? '' : 'imported '}{scoped.length === 1 ? 'run' : 'runs'}{connection ? ' in this project' : ''}
            </p></div>
              <select aria-label="Filter by verdict" value={verdict} onChange={(event) => setVerdict(event.target.value as Verdict | '')}>
                <option value="">All verdicts</option>{verdictOptions.map((value) => <option key={value}>{value}</option>)}
              </select>
            </div>
            {visible.length ? <ul className="run-list">{visible.map((run) => <li key={run.index}>
              <button aria-pressed={current?.index === run.index} onClick={() => setSelected(run.index)}>
                <div className="run-row-top"><strong>{workflowName(run.report.workflowId)}</strong><Badge value={run.report.decision.verdict} /></div>
                <small>{runLabel(run)} · {timeFor(run)}</small>
              </button>
            </li>)}</ul> : <p className="empty-evidence">No reports match this filter.</p>}
          </section>
          {current && <RunDetails run={current} labels={labels} diagnostic={runDiagnostics.get(current.report.metadata?.runId ?? '')} />}
        </div> : <section className="panel empty-state"><h2>Import your first run</h2><p>{connection ? 'Approved runs for this project appear here. You can also import a local report.' : 'Select one or more JSON reports saved by the UserX CLI.'}</p>{importButton('primary-button dark')}</section>}
      </div>
    </main>
  </div>;
}
