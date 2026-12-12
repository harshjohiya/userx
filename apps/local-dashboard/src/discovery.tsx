import { GenericRegistration } from './generic-registration';
import { useEffect, useState, type ReactNode } from 'react';
import { command, type Connection } from './author';

type DiscoverySelect = (id: string, options?: Connection) => Promise<void>;
type Control = { role: string | null; name: string; type: string; field: boolean; disabled: boolean; required: boolean;
  form: number | null; submit: boolean; selector: string | null; locator: { role: string; name: string } | null;
  options: { label: string; disabled: boolean }[] };
type MapResult = { mapId: string; map: { pages: { path: string; title: string; depth: number; landmarks: { element: string; name: string }[];
  controls: Control[]; links: string[]; validation: string[]; forms: { path: string | null; method: string; controls: number }[] }[];
  unavailable: string[]; blocked: Record<string, number>; responses: { bytes: number; rejected: number; exhausted: boolean };
  requests: number; redirects: number; timedOut: boolean; limited: boolean } };
type Preview = { id: string; model: string; instruction: string; input: unknown };
type Registration = { id: string; url: string; pages: string[]; requests: { origin: string; path: string; method: string; query?: string }[];
  staticReads: { resourceTypes: string[]; paths: string[]; prefixes: string[] };
  clicks: string[]; completionTargets: { role: string; name: string }[]; observers: { id: string; role: string; label: string }[] };
type Draft = { steps: { action: string; path: string; name?: string; role?: string; type?: string }[];
  preconditions: string[]; uiOutcomes: string[]; savedEvidence: string[]; unknowns: string[];
  evidence: { records: string; countsAndFields: string; readCandidates: string[];
    ownership: string; freshness: string; configuration: string };
  usability: { path: string; name: string; issue: string }[] };
type Finding = { category: 'observed' | 'reproduced' | 'hypothesis'; ref: string | null; code: string; detail: string; runId?: string };
type AgentArchive = { session: null | { status: string; persona: string;
  timeline: { event: string; ref?: string; controls?: number; choices?: number; reason?: string }[];
  observations: { ref: string; controls: number; forms: number; links: number; validation: number }[];
  findings: Finding[];
  candidates: { provider: string; mode: string | null; actions: { action: string; ref: string }[]; unresolved: number }[];
  calls: { mode: string; model: string | null; requestedModel: string; durationMs: number;
    inputTokens: number | null; outputTokens: number | null; error: string | null; validationError?: string }[];
}; findings: Finding[] };
type Reference = { ref: string; action: string; name?: string; path: string };
const label = (value: string) => value.replaceAll('-', ' ').replaceAll('_', ' ');

export function ConnectApplication({ connection, select }: { connection: Connection; select: DiscoverySelect }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  return <>
    <button type="button" className="secondary-button" onClick={() => setOpen(!open)}>Connect application</button>
    {open && <form className="review-box" onSubmit={(event) => {
      event.preventDefault();
      const values = new FormData(event.currentTarget);
      const value = (key: string) => String(values.get(key) ?? '').trim();
      const lines = (key: string) => value(key).split(/\s+/u).filter(Boolean);
      setError('');
      setPending(true);
      void (async () => {
        const url = new URL(value('url'));
        const id = value('id') || value('name').toLowerCase().replace(/[^a-z0-9]+/gu, '-').replace(/^-|-$/gu, '').slice(0, 64);
        if (!/^[a-z][a-z0-9-]{0,63}$/u.test(id)) throw new Error('Choose an application ID that starts with a letter.');
        const next = await command<Connection>(connection, 'connect', { id, name: value('name'), url: url.href,
          objective: value('objective'), profileId: null, boundaries: { authorized: values.has('authorized'),
            staging: values.has('staging'), scripts: values.has('scripts'), paths: [...new Set([url.pathname, ...lines('paths')])],
            reads: lines('reads'), pages: Number(value('pages')), requests: Number(value('requests')), depth: Number(value('depth')),
            seconds: Number(value('seconds')), auth: value('cookie') || value('environment')
              ? { cookie: value('cookie'), environment: value('environment') } : null } });
        await select(id, next);
        setOpen(false);
      })().catch((cause: Error) => setError(cause.message)).finally(() => setPending(false));
    }}>
      <label>Application name<input name="name" required maxLength={64} /></label>
      <label>Authorized URL<input name="url" type="url" required placeholder="http://127.0.0.1:4178/" /></label>
      <label>Testing objective<textarea name="objective" required maxLength={320} rows={2} /></label>
      <p className="muted">Start with the app on a test instance and a synthetic account. You can review discovered routes before allowing them.</p>
      <details><summary>Advanced discovery settings</summary>
      <label>Application ID<input name="id" pattern="[a-z][a-z0-9\-]{0,63}" placeholder="example-tasks" /></label>
      <label>Additional allowed pages<textarea name="paths" rows={2} placeholder="/settings" /></label>
      <label>Allowed GET and HEAD resource paths<textarea name="reads" rows={2} placeholder="/assets/app.css" /></label>
      <div className="author-inline">
        <label>Pages<input name="pages" type="number" min="1" max="8" defaultValue="4" required /></label>
        <label>Requests<input name="requests" type="number" min="1" max="80" defaultValue="40" required /></label>
        <label>Link depth<input name="depth" type="number" min="0" max="3" defaultValue="2" required /></label>
        <label>Seconds<input name="seconds" type="number" min="1" max="20" defaultValue="12" required /></label>
      </div>
      <label className="checkbox"><input name="scripts" type="checkbox" />Render application scripts with the declared read rules</label>
      <details><summary>Synthetic session cookie</summary>
        <label>Cookie name<input name="cookie" autoComplete="off" /></label>
        <label>Server environment variable<input name="environment" placeholder="USERX_DISCOVERY_SESSION" autoComplete="off" /></label>
        <p className="muted">Use a server-side JSON value with the authorized origin, cookie name and synthetic session value.</p>
      </details>
      </details>
      <label className="checkbox"><input name="staging" type="checkbox" />This is an authorized HTTPS staging application</label>
      <p className="muted">An authorized GET or HEAD can still have side effects in the application.</p>
      <label className="checkbox"><input name="authorized" type="checkbox" required />I authorize these reads on an isolated local or staging application</label>
      <button className="primary-button dark" disabled={pending}>Create discovery project</button>
      {error && <p className="author-error" role="alert">{error}</p>}
    </form>}
  </>;
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <section className="panel author-card"><h2>{title}</h2>{children}</section>;
}

function AgentActivity({ archive }: { archive?: AgentArchive }) {
  const snapshot = archive?.session;
  const findings = [...(snapshot?.findings ?? []), ...(archive?.findings ?? [])];
  if (!snapshot && !findings.length) return null;
  return <>
    {snapshot && <Panel title="Agent activity">
      <p><strong>{label(snapshot.status)}</strong> · {label(snapshot.persona)}</p>
      <ol className="agent-timeline">{snapshot.timeline.map(({ event, ref, controls, choices, reason }, index) => <li key={index}>
        {event === 'navigate' ? 'Proposed and permitted navigation to ' + ref :
          event === 'observe' ? [ref, controls + ' controls observed', choices + ' goal-relevant choices'].join(' · ') :
          event === 'unavailable' ? ref + ' could not be observed' : 'Stopped · ' + label(reason ?? snapshot.status)}
      </li>)}</ol>
      <details><summary>Saved observations and candidate actions</summary>
        <ul>{snapshot.observations.map(({ ref, controls, forms, links, validation }) => <li key={ref}>
          {ref} · {controls} controls · {forms} forms · {links} links · {validation} validation messages
        </li>)}</ul>
        {snapshot.candidates.map(({ provider, mode, actions, unresolved }, index) => <p key={index}>
          {provider}{mode ? ' · ' + mode : ''} · {actions.map(({ action, ref }) => action + ' ' + ref).join(' → ')} · {unresolved} unresolved
        </p>)}
      </details>
      {snapshot.calls.length > 0 && <details><summary>Provider calls</summary><ul>
        {snapshot.calls.map((call, index) => <li key={index}>{call.mode} · {call.model ?? call.requestedModel} · {call.durationMs} ms ·
          {' '}{call.inputTokens ?? 'unknown'} input tokens · {call.outputTokens ?? 'unknown'} output tokens
          {call.error || call.validationError ? ' · ' + (call.error ?? call.validationError) : ''}</li>)}
      </ul></details>}
    </Panel>}
    {findings.length > 0 && <Panel title="Findings">
      {([['observed', 'Directly observed'], ['reproduced', 'Reproduced through approved execution'],
        ['hypothesis', 'Hypotheses to verify']] as const).map(([category, title]) => {
        const items = findings.filter((finding) => finding.category === category);
        return items.length ? <details key={category} open><summary>{title}</summary><ul>
          {items.map(({ ref, code, detail, runId }, index) => <li key={index}><strong>{label(code)}</strong>
            {ref ? ' · ' + ref : ''}{runId ? ' · Run ' + runId.slice(0, 8) : ''}<br />{detail}</li>)}
        </ul></details> : null;
      })}
    </Panel>}
  </>;
}

export function RegisteredAgent({ connection, projectEditor, author, active }: {
  connection: Connection; projectEditor: ReactNode; author: () => void; active: boolean;
}) {
  const [archive, setArchive] = useState<AgentArchive>();
  useEffect(() => {
    if (!active) return;
    let current = true;
    void command<AgentArchive>(connection, 'agentstate', {}).then((value) => { if (current) setArchive(value); }).catch(() => {});
    return () => { current = false; };
  }, [active, connection]);
  return <div className="author-body">
    <div className="page-title"><div><h1>Testing agent</h1><p className="muted">{connection.project.name}</p></div></div>
    <div className="author-layout">
      <div className="author-context"><Panel title="Application">
        {projectEditor}
        <button className="secondary-button" onClick={author}>Open journey approval</button>
      </Panel></div>
      <div className="author-editor">
        <AgentActivity archive={archive} />
        {!archive?.session && !archive?.findings.length && <Panel title="Investigation">
          <p>Connect a discovery project to start a persona-guided investigation. Approved runs for this project appear in Run history.</p>
        </Panel>}
      </div>
    </div>
  </div>;
}

export function DiscoveryStudio({ connection, projectEditor, select }: {
  connection: Connection; projectEditor: ReactNode; select: DiscoverySelect;
}) {
  const [result, setResult] = useState<MapResult>();
  const [reviewed, setReviewed] = useState(false);
  const [preview, setPreview] = useState<Preview>();
  const [draft, setDraft] = useState<Draft>();
  const [provider, setProvider] = useState('deterministic');
  const [draftProvider, setDraftProvider] = useState('');
  const [profileId, setProfileId] = useState('');
  const [registration, setRegistration] = useState<Registration>();
  const [busy, setBusy] = useState('');
  const [canCancel, setCanCancel] = useState(false);
  const [error, setError] = useState('');
  const [objective, setObjective] = useState(connection.project.objective);
  const [persona, setPersona] = useState('first-time');
  const [knowledge, setKnowledge] = useState('');
  const [approach, setApproach] = useState('');
  const [archive, setArchive] = useState<AgentArchive>();
  const [references, setReferences] = useState<Reference[]>([]);
  const [mode, setMode] = useState('structural');
  const [syntheticObjective, setSyntheticObjective] = useState('');
  const [semanticLabels, setSemanticLabels] = useState<Record<string, string>>({});
  const project = connection.project;
  useEffect(() => {
    let current = true;
    void command<AgentArchive>(connection, 'agentstate', {}).then((value) => { if (current) setArchive(value); }).catch(() => {});
    return () => { current = false; };
  }, [connection]);
  const profiles = (connection.profiles ?? []).filter(({ origin, pages }) =>
    origin === new URL(project.url).origin && pages.includes(new URL(project.url).pathname));
  async function work(label: string, action: () => Promise<void>, cancellable = false) {
    setError(''); setBusy(label); setCanCancel(cancellable);
    try { await action(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Local operation failed'); }
    finally { setBusy(''); setCanCancel(false); }
  }
  function generate(previewId: string | null) {
    setDraft(undefined); setPreview(undefined); setRegistration(undefined);
    void work('Generating candidate', async () => {
      try {
        const response = await command<{ provider: string; draft: Draft }>(connection, 'generate', { provider, previewId });
        setDraft(response.draft); setDraftProvider(response.provider);
      } finally { await refreshArchive(); }
    }, provider === 'anthropic');
  }
  async function refreshArchive() {
    const value = await command<AgentArchive>(connection, 'agentstate', {}).catch(() => undefined);
    if (value) setArchive(value);
  }
  function clearInvestigation() {
    setResult(undefined); setReviewed(false); setDraft(undefined); setPreview(undefined); setRegistration(undefined);
    setReferences([]); setSemanticLabels({});
  }
  const map = result?.map;
  return <div className="author-body">
    <div className="page-title author-title"><div><p className="eyebrow">Testing agent</p><h1>Discover an application</h1><p className="muted">{project.name}</p></div></div>
    <GenericRegistration connection={connection} select={select} />
    {busy && <div className="author-status" role="status">{busy}{canCancel && <button className="secondary-button"
      onClick={() => void command(connection, 'cancel', {}).catch((cause: Error) => setError(cause.message))}>Cancel operation</button>}</div>}
    {error && <p className="author-error" role="alert">{error}</p>}
    <fieldset className="author-layout" disabled={Boolean(busy)}>
      <div className="author-context">
        <Panel title="Application">
          {projectEditor}<p className="muted">{project.url}</p>
          <p>Allowed pages {project.pages.join(', ')}</p>
          {project.explorationBounds && <details><summary>Exploration boundaries</summary>
            <p>{project.explorationBounds.pages} pages · {project.explorationBounds.depth} link hops · {project.explorationBounds.requests} requests · {project.explorationBounds.seconds} seconds</p>
            <p>Application scripts {project.explorationBounds.scripts ? 'enabled' : 'disabled'}</p>
            <p>Approved resource reads {project.explorationBounds.reads.join(', ') || 'none'}</p>
          </details>}
          <label>User persona<select value={persona} onChange={(event) => { setPersona(event.target.value); clearInvestigation(); }}>
            <option value="first-time">First-time user</option><option value="non-technical">Non-technical user</option>
            <option value="experienced">Experienced user</option><option value="custom">Developer-defined persona</option>
          </select></label>
          {persona === 'custom' && <>
            <label>Assumed knowledge<input maxLength={160} value={knowledge} onChange={(event) => { setKnowledge(event.target.value); clearInvestigation(); }} /></label>
            <label>Interaction constraints<input maxLength={160} placeholder="Avoid administrative pages" value={approach}
              onChange={(event) => { setApproach(event.target.value); clearInvestigation(); }} /></label>
          </>}
          <label>Exploration objective<textarea maxLength={320} rows={3} value={objective}
            onChange={(event) => { setObjective(event.target.value); clearInvestigation(); }} /></label>
          <button className="primary-button dark" disabled={!objective.trim() || persona === 'custom' && (!knowledge.trim() || !approach.trim())} onClick={() => {
            clearInvestigation();
            void work('Exploring application', async () => {
              const profile = { kind: persona, ...(persona === 'custom' && { knowledge, approach }) };
              setResult(await command<MapResult>(connection, 'applicationmap', { persona: profile, objective }));
              await refreshArchive();
            }, true);
          }}>Discover application</button>
        </Panel>
        {map && <Panel title="Application map">
          <p>{map.pages.length} {map.pages.length === 1 ? 'page' : 'pages'} · {map.requests} requests · {map.redirects} blocked redirects</p>
          {map.responses.rejected > 0 && <p>Response limits blocked {map.responses.rejected} responses.
            {map.responses.exhausted ? ' Total response budget exhausted.' : ''}</p>}
          {Object.values(map.blocked).some(Boolean) && <p className="muted">Blocked requests {Object.entries(map.blocked)
            .filter(([, count]) => count).map(([reason, count]) => reason + ' ' + count).join(', ')}</p>}
          {(map.limited || map.timedOut || map.unavailable.length > 0) &&
            <p className="muted">{map.timedOut ? 'Time limit reached. ' : ''}{map.limited ? 'Exploration stopped at its boundary. ' : ''}
              {map.unavailable.length ? 'Unavailable pages ' + map.unavailable.join(', ') : ''}</p>}
          {map.pages.map((page) => <details key={page.path} open>
            <summary>{page.title ? page.title + ' · ' : ''}{page.path}</summary>
            {page.landmarks.length > 0 && <p>Structure {page.landmarks.map(({ element, name }) => name || element).join(', ')}</p>}
            {page.links.length > 0 && <p>Links to {page.links.join(', ')}</p>}
            {page.forms.map((form, i) => <p key={i}>Form {i + 1} · {form.method} · {form.controls} controls{form.path ? ' · ' + form.path : ''}</p>)}
            <ul>{page.controls.map((item, i) => <li key={i}>
              <strong>{item.name || 'Unnamed control'}</strong> · {item.role ?? item.type}{item.field ? ' · ' + item.type : ''}
              {item.selector && <> · <code>{item.selector}</code></>}
              {item.disabled ? ' · disabled or read-only' : ''}{item.required ? ' · required' : ''}
              {item.submit ? ' · workflow entry point' : ''}{!item.locator && !item.selector ? ' · unresolved locator' : ''}
              {item.options.length ? ' · options ' + item.options.map(({ label, disabled }) => label + (disabled ? ' (disabled)' : '')).join(', ') : ''}
            </li>)}</ul>
            {page.validation.length > 0 && <p>Visible validation {page.validation.join(' · ')}</p>}
          </details>)}
          <button className="secondary-button" disabled={reviewed || !map.pages.length} onClick={() => void work('Reviewing map', async () => {
            const { references } = await command<{ references: Reference[] }>(connection, 'reviewmap', { mapId: result.mapId });
            setReferences(references); setReviewed(true);
          })}>{reviewed ? 'Map reviewed' : 'Confirm map reviewed'}</button>
        </Panel>}
      </div>
      <div className="author-editor">
        <AgentActivity archive={archive} />
        <Panel title="Candidate journey">
          <p className="muted">A reviewed map supports drafting. Execution requires a trusted registration, an evidence contract and run approval.</p>
          <label>Planner<select value={provider} onChange={(event) => { setProvider(event.target.value); setPreview(undefined); }}>
            <option value="deterministic">Deterministic · Local</option>
            <option value="anthropic" disabled={!connection.model}>Anthropic{connection.model ? '' : ' · Unconfigured'}</option>
          </select></label>
          {provider === 'anthropic' && <label>Model input<select value={mode} onChange={(event) => {
            setMode(event.target.value); setPreview(undefined);
          }}><option value="structural">Structural metadata</option><option value="semantic">Reviewed synthetic context</option></select></label>}
          {provider === 'anthropic' && mode === 'semantic' && <details open><summary>Provide synthetic context</summary>
            <p>Enter synthetic labels and an objective you authorize for transmission. Observed application text stays in the map.</p>
            <label>Synthetic model objective<textarea maxLength={280} value={syntheticObjective}
              onChange={(event) => { setSyntheticObjective(event.target.value); setPreview(undefined); }} /></label>
            {references.slice(0, 24).map(({ ref, name, path, action }) => <label key={ref}>
              {ref} · {action} · {name || path}
              <input aria-label={'Synthetic label for ' + ref} maxLength={90} value={semanticLabels[ref] ?? ''} onChange={(event) => {
                setSemanticLabels({ ...semanticLabels, [ref]: event.target.value }); setPreview(undefined);
              }} />
            </label>)}
          </details>}
          <button className="primary-button dark" disabled={!reviewed} onClick={() => provider === 'deterministic' ? generate(null) :
            void work('Preparing model input', async () => {
              const semantic = mode === 'structural' ? null : { objective: syntheticObjective,
                labels: Object.entries(semanticLabels).filter(([, value]) => value.trim()).map(([ref, label]) => ({ ref, label })) };
              setPreview(await command<Preview>(connection, 'preview', { mode, semantic }));
            })}>
            {provider === 'deterministic' ? 'Generate candidate' : 'Review model input'}</button>
          {preview && <div className="review-box">
            <strong>Send to {preview.model}</strong><pre>{preview.instruction}{'\n\n'}{JSON.stringify(preview.input)}</pre>
            <button className="primary-button dark" onClick={() => generate(preview.id)}>Send reviewed input</button>
          </div>}
          {draft && <>
            <p><strong>Incomplete</strong> · {draftProvider === 'deterministic' ? 'Deterministic proposal' : 'Anthropic proposal'}</p>
            <ol>{draft.steps.map(({ action, path, name, role }, index) =>
              <li key={index}>{action === 'navigate' ? 'Navigate to ' + path : [action, name || path, role].filter(Boolean).join(' · ')}</li>)}</ol>
            <details open><summary>Requirements and corrections</summary>
              <ul>{[...draft.preconditions, ...draft.uiOutcomes, ...(draftProvider === 'anthropic' ? [] : draft.unknowns)].map((item, index) => <li key={index}>{item}</li>)}</ul>
            </details>
            {draftProvider === 'anthropic' && draft.unknowns.length > 0 && <details open><summary>AI hypotheses requiring verification</summary>
              <ul>{draft.unknowns.map((item, index) => <li key={index}>{item}</li>)}</ul>
            </details>}
            {draft.usability.length > 0 && <details><summary>Potential usability issues</summary><ul>
              {draft.usability.map(({ path, name, issue }, index) => <li key={index}>{path} · {name || 'Unnamed control'} · {issue}</li>)}</ul></details>}
          </>}
        </Panel>
        {draft && <Panel title="Configure execution and evidence">
          <p>{draft.evidence.records} {draft.evidence.countsAndFields}</p>
          {draft.savedEvidence.length > 0 && <ul>{draft.savedEvidence.map((requirement, index) => <li key={index}>{requirement}</li>)}</ul>}
          <p>{draft.evidence.ownership} {draft.evidence.freshness}</p>
          <p>{draft.evidence.configuration}</p>
          {draft.evidence.readCandidates.length > 0 && <p>Observed JSON reads for developer investigation {draft.evidence.readCandidates.join(', ')}.</p>}
          <p className="muted">Determine the actual read endpoint from application documentation or source and register it explicitly.</p>
          {profiles.length ? <><label>Trusted local registration<select value={profileId} onChange={(event) => {
            setProfileId(event.target.value); setRegistration(undefined);
          }}>
            <option value="">Select registration</option>{profiles.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select></label>
            <button className="secondary-button" disabled={!profileId} onClick={() => void work('Reviewing registration', async () =>
              setRegistration(await command<Registration>(connection, 'reviewregistration', { profileId })))}>Review registration permissions</button>
            {registration && <div className="review-box">
              <strong>{registration.url}</strong>
              <p>Allowed pages {registration.pages.join(', ')}</p>
              <ul>{registration.requests.map(({ origin, path, method, query }, index) =>
                <li key={index}>{method} {origin}{path}{query ? (query === '*' ? ' (any approved query)' : query) : ''}</li>)}</ul>
              <details><summary>Same-origin static resource reads</summary>
                <p>{registration.staticReads.resourceTypes.join(', ')}</p>
                <p>{[...registration.staticReads.paths, ...registration.staticReads.prefixes.map((prefix) => prefix + '*')].join(', ')}</p>
              </details>
              <p>Submit controls {registration.clicks.join(', ') || 'none'}</p>
              <p>Completion controls {registration.completionTargets.map(({ name, role }) => name + ' (' + role + ')').join(', ') || 'none'}</p>
              <p>Evidence observers {registration.observers.map(({ label, role }) => label + ' (' + role + ')').join(', ')}</p>
              <button className="primary-button dark" onClick={() => void work('Registering', async () => {
                const next = await command<Connection>(connection, 'register', { profileId, reviewId: registration.id });
                await select(project.id, next);
              })}>Attach registration and transfer draft</button>
            </div>}</> :
            <p className="muted">No local registration matches this start URL. Add a trusted profile to the local registry and restart the service.</p>}
        </Panel>}
      </div>
    </fieldset>
  </div>;
}
