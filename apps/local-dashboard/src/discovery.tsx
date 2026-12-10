import { useState, type ReactNode } from 'react';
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
        const id = value('id');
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
      <label>Application ID<input name="id" required pattern="[a-z][a-z0-9\-]{0,63}" placeholder="example-tasks" /></label>
      <label>Application name<input name="name" required maxLength={64} /></label>
      <label>Authorized URL<input name="url" type="url" required placeholder="http://127.0.0.1:4178/" /></label>
      <label>Testing objective<textarea name="objective" required maxLength={320} rows={2} /></label>
      <label>Additional allowed pages<textarea name="paths" rows={2} placeholder="/settings" /></label>
      <label>Allowed GET and HEAD resource paths<textarea name="reads" rows={2} placeholder="/assets/app.css" /></label>
      <div className="author-inline">
        <label>Pages<input name="pages" type="number" min="1" max="8" defaultValue="4" required /></label>
        <label>Requests<input name="requests" type="number" min="1" max="80" defaultValue="40" required /></label>
        <label>Link depth<input name="depth" type="number" min="0" max="3" defaultValue="2" required /></label>
        <label>Seconds<input name="seconds" type="number" min="1" max="20" defaultValue="12" required /></label>
      </div>
      <label className="checkbox"><input name="staging" type="checkbox" />This is an authorized HTTPS staging application</label>
      <label className="checkbox"><input name="scripts" type="checkbox" />Render application scripts with the declared read rules</label>
      <details><summary>Synthetic session cookie</summary>
        <label>Cookie name<input name="cookie" autoComplete="off" /></label>
        <label>Server environment variable<input name="environment" placeholder="USERX_DISCOVERY_SESSION" autoComplete="off" /></label>
        <p className="muted">Use a server-side JSON value with the authorized origin, cookie name and synthetic session value.</p>
      </details>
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
  const project = connection.project;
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
      const response = await command<{ provider: string; draft: Draft }>(connection, 'generate', { provider, previewId });
      setDraft(response.draft); setDraftProvider(response.provider);
    }, provider === 'anthropic');
  }
  const map = result?.map;
  return <div className="author-body">
    <div className="page-title author-title"><div><h1>Discover an application</h1><p className="muted">{project.name} · {project.objective}</p></div></div>
    {busy && <div className="author-status" role="status">{busy}{canCancel && <button className="secondary-button"
      onClick={() => void command(connection, 'cancel', {}).catch((cause: Error) => setError(cause.message))}>Cancel operation</button>}</div>}
    {error && <p className="author-error" role="alert">{error}</p>}
    <fieldset className="author-layout" disabled={Boolean(busy)}>
      <div className="author-context">
        <Panel title="Application">
          {projectEditor}<p className="muted">{project.url}</p>
          <p>Allowed pages {project.pages.join(', ')}</p>
          <button className="primary-button dark" onClick={() => {
            setResult(undefined); setReviewed(false); setDraft(undefined); setPreview(undefined); setRegistration(undefined);
            void work('Discovering application', async () => setResult(await command<MapResult>(connection, 'applicationmap', {})), true);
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
            await command(connection, 'reviewmap', { mapId: result.mapId }); setReviewed(true);
          })}>{reviewed ? 'Map reviewed' : 'Confirm map reviewed'}</button>
        </Panel>}
      </div>
      <div className="author-editor">
        <Panel title="Candidate journey">
          <p className="muted">A reviewed map supports drafting. Execution requires a trusted registration, an evidence contract and run approval.</p>
          <label>Planner<select value={provider} onChange={(event) => { setProvider(event.target.value); setPreview(undefined); }}>
            <option value="deterministic">Deterministic · Local</option>
            <option value="anthropic" disabled={!connection.model}>Anthropic{connection.model ? '' : ' · Unconfigured'}</option>
          </select></label>
          <button className="primary-button dark" disabled={!reviewed} onClick={() => provider === 'deterministic' ? generate(null) :
            void work('Preparing model input', async () => setPreview(await command<Preview>(connection, 'preview', {})))}>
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
              <ul>{[...draft.preconditions, ...draft.uiOutcomes, ...draft.unknowns].map((item, index) => <li key={index}>{item}</li>)}</ul>
            </details>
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
