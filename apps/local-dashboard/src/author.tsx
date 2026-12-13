import { useEffect, useState, type ReactNode } from 'react';
import { AdaptiveExploration } from './adaptive-exploration';
import { ExternalAgent, type CandidateDraft } from './external-agent';
import { observerMessages, type ObserverCode } from './observer-preflight';

type Scalar = string | number | boolean | null;
type Source = { id: string; role: 'ui' | 'saved'; count: number; fields: Record<string, Scalar> };
type Step = { action: 'navigate'; path: string } | { action: 'attach' | 'fill' | 'select'; inputId: string; fixture: string }
  | { action: 'click' | 'read-click' | 'wait-visible'; locator: { name: string; role: string } };
export type Plan = { schemaVersion: 1; workflowId: string; contractRevision: string; objective: string; steps: Step[];
  preconditions: string[]; uiOutcomes: string[]; savedEvidence: string[]; unknowns: string[]; expected: Source[] };
type Locator = { name: string; role: string };
type Binding = { id: string; selector: string; entries: { id: string; value: string }[] };
type Project = { id: string; name: string; url: string; objective: string; contractRevision: string; workflowId: string;
  pages: string[]; clicks: string[]; labels: string[]; fileInputs: { id: string; fixture: string }[];
  inputs?: Binding[]; selects?: Binding[]; controls?: { name: string; selector: string }[]; templateLabel?: string; fixtureNote?: string;
  generic?: boolean; defaultPersona?: string;
  adaptive?: { controls: (Locator & { interaction?: string })[] }; completionTargets?: Locator[]; discovery?: boolean;
  explorationBounds?: { pages: number; depth: number; seconds: number; requests: number; scripts: boolean; reads: string[] };
  defaults: Source[]; observers: { id: string; role: Source['role']; label: string; fields: string[] }[] };
export type ProjectSettings = { id: string; name: string; url: string; profileId: string | null; boundaries?: object };
export type Connection = { project: Project; token: string; model: boolean; startAtProjects?: boolean; externalEnabled?: boolean; projects?: ProjectSettings[];
  profiles?: { id: string; name: string; url: string; origin: string; pages: string[] }[] };
type Inventory = { pages: { path: string; links: string[]; controls: ({ kind: 'file' | 'input' | 'select'; id: string } |
  { kind: 'control'; role: string; name: string })[]; forms: { method: string; controls: number }[] }[] };
type Preview = { id: string; model: string; instruction: string; input: unknown };
type Review = { id: string; journeyId?: string; url: string; plan: Plan; pages: string[];
  routes: { origin: string; method: string; path: string; query?: string }[];
  staticReads: { resourceTypes: string[]; prefixes: string[]; paths: string[] };
  limits: { journeyMs: number; observerMs: number; submitMs: number; visibleMs: number }; observerPreflight?: ObserverCode };
type Draft = { id: string; title: string; updatedAt: string };
type Status = { progress: string; reports: unknown[]; labels: unknown; diagnostics: unknown; journeys: Draft[];
  error?: string; blockedObserver?: ObserverCode };

const readable = (code: string) => code.toLowerCase().replaceAll('_', ' ').replace(/^./u, (initial) => initial.toUpperCase());
const roles = ['heading', 'button', 'link', 'textbox', 'checkbox', 'combobox'];
const actions = { navigate: 'Navigate', attach: 'Attach synthetic file', fill: 'Fill synthetic text',
  select: 'Select declared option', click: 'Submit with button', 'read-click': 'Activate read-only control', 'wait-visible': 'Wait for visible control' };
const available = (project: Project) => Object.entries(actions).filter(([action]) =>
  (action !== 'attach' || project.fileInputs.length) && (action !== 'fill' || project.inputs?.length) &&
  (action !== 'select' || project.selects?.length) && (action !== 'click' || project.clicks.length) &&
  (action !== 'read-click' || readControls(project).length) && (action !== 'wait-visible' || project.labels.length));
const readControls = (project: Project) => (project.adaptive?.controls ?? []).filter(({ interaction }) => interaction === 'read');
const errors: Record<string, string> = {
  INVALID_PROJECT: 'Check the application name, isolated test URL and project ID. Local URLs use localhost or loopback. Staging URLs require HTTPS and explicit authorization.',
  INVALID_GENERIC_REGISTRATION: 'Choose a reviewed goal, a valid visible-result check and at most one write. Review any new routes or controls before saving.',
  INVALID_OBSERVER_CONFIGURATION: 'Check the exact API path, marker field and value, and both credential settings if authentication is required.',
  MAP_REVIEW_REQUIRED: 'Discovery has changed. Run discovery again and review the new permissions.',
  CONTEXT_REVIEW_REQUIRED: 'The exploration review is missing or expired. Review and share fresh context.',
  STALE_CONTEXT: 'The shared context is stale or already used. Close it and create a fresh preview.',
  DISCOVERY_REQUIRED: 'Discover the application before preparing a configuration or journey.',
  WORKSPACE_FULL: 'This local workspace has reached its limit. Start UserX with a separate workspace for new sessions.',
  BUSY: 'A local operation is still running. Wait for it to finish or use its cancellation control.',
  INVALID_PLAN: 'Check the plan and evidence fields. Start with a navigation step.',
  INVALID_STEP: 'Choose a registered locator, fixture or page.',
  INVALID_WAIT_TARGET: 'Choose the registered completion control for the wait step before approving.',
  CONTRACT_REVISION_CONFLICT: 'Choose a new contract revision for this change to the evidence declaration.',
  PLAN_REVIEW_REQUIRED: 'Review the complete plan and confirm its requirements.',
  MODEL_INVALID_OUTPUT: 'The model returned an unsupported plan. Review the input or choose deterministic drafting.',
  MODEL_REQUEST_FAILED: 'The model request failed. Check the server-side provider settings or choose deterministic drafting.',
  MODEL_TIMEOUT: 'The model request timed out. You can choose deterministic drafting.',
  LOCAL_OPERATION_FAILED: 'The local operation failed. Check that the isolated fixture is running.',
  LOCAL_FIXTURE_REQUIRED: 'Start the isolated application fixture before discovering the project.',
};

export async function command<T>(connection: Connection, action: string, data: object, projectId = connection.project.id): Promise<T> {
  const response = await fetch(`/api/${action}`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-UserX-Token': connection.token, 'X-UserX-Project': projectId }, body: JSON.stringify(data) });
  const result = await response.json();
  if (!response.ok) throw new Error(errors[result.error] ?? readable(String(result.error)));
  return result as T;
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return <section className="panel author-card"><h2>{title}</h2>{children}</section>;
}

function newStep(action: Step['action'], project: Project): Step {
  if (action === 'navigate') return { action, path: project.pages[0] };
  if (action === 'attach') return { action, inputId: project.fileInputs[0].id, fixture: project.fileInputs[0].fixture };
  if (action === 'fill' || action === 'select') {
    const field = (action === 'fill' ? project.inputs : project.selects)![0];
    return { action, inputId: field.id, fixture: field.entries[0].id };
  }
  if (action === 'read-click') { const { role, name } = readControls(project)[0]; return { action, locator: { role, name } }; }
  if (action === 'wait-visible' && project.completionTargets?.length) return { action, locator: project.completionTargets[0] };
  return { action, locator: action === 'click' ? { role: 'button', name: project.clicks[0] } : { role: 'heading', name: project.labels[0] } };
}

function StepEditor({ step, project, update }: { step: Step; project: Project; update: (step: Step) => void }) {
  return <>
    <label>Action<select value={step.action} onChange={(event) => update(newStep(event.target.value as Step['action'], project))}>
      {available(project).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    {step.action === 'navigate' && <label>Page<select value={step.path} onChange={(event) => update({ ...step, path: event.target.value })}>
      {project.pages.map((path) => <option key={path}>{path}</option>)}</select></label>}
    {step.action === 'attach' && <label>Synthetic file<select value={step.inputId} onChange={(event) => {
      const file = project.fileInputs.find(({ id }) => id === event.target.value);
      if (file) update({ action: 'attach', inputId: file.id, fixture: file.fixture });
    }}>{project.fileInputs.map(({ id, fixture }) => <option value={id} key={id}>{fixture}</option>)}</select></label>}
    {(step.action === 'fill' || step.action === 'select') && (() => {
      const fields = (step.action === 'fill' ? project.inputs : project.selects) ?? [];
      return <>
        <label>Registered field<select value={step.inputId} onChange={(event) => {
          const field = fields.find(({ id }) => id === event.target.value);
          if (field) update({ ...step, inputId: field.id, fixture: field.entries[0].id });
        }}>{fields.map(({ id }) => <option key={id}>{id}</option>)}</select></label>
        <label>Synthetic entry<select value={step.fixture} onChange={(event) => update({ ...step, fixture: event.target.value })}>
          {fields.find(({ id }) => id === step.inputId)?.entries.map(({ id }) => <option key={id}>{id}</option>)}</select></label>
      </>;
    })()}
    {step.action === 'read-click' && <label>Read-only control<select
      value={readControls(project).findIndex(({ role, name }) => role === step.locator.role && name === step.locator.name)}
      onChange={(event) => {
        const { role, name } = readControls(project)[Number(event.target.value)];
        update({ ...step, locator: { role, name } });
      }}>{readControls(project).map(({ role, name }, index) =>
        <option value={index} key={index}>{name} ({role})</option>)}</select></label>}
    {step.action === 'wait-visible' && project.completionTargets?.length ? (() => {
      const targets = project.completionTargets;
      const selected = targets.findIndex((target) => step.locator.role === target.role && step.locator.name === target.name);
      return <label>Completion control<select value={selected < 0 ? '' : selected} onChange={(event) => update({ ...step, locator: targets[Number(event.target.value)] })}>
        {selected < 0 && <option value="" disabled>Choose a registered control</option>}
        {targets.map((target, index) => <option key={index} value={index}>{target.name} ({target.role})</option>)}
      </select></label>;
    })() : (step.action === 'click' || step.action === 'wait-visible') && <>
      {step.action === 'wait-visible' && <label>Role<select value={step.locator.role} onChange={(event) => update({ ...step,
        locator: { ...step.locator, role: event.target.value } })}>{roles.map((role) => <option key={role}>{role}</option>)}</select></label>}
      <label>Control<select value={step.locator.name} onChange={(event) => update({ ...step, locator: { ...step.locator, name: event.target.value } })}>
        {(step.action === 'click' ? project.clicks : project.labels).map((name) => <option key={name}>{name}</option>)}</select></label>
    </>}
  </>;
}

function EvidenceEditor({ project, expected, update }: { project: Project; expected: Source[]; update: (sources: Source[]) => void }) {
  const replace = (source: Source) => update(expected.map((entry) => entry.id === source.id ? source : entry));
  return <div className="evidence-editor">
    <button type="button" className="secondary-button" onClick={() => update(structuredClone(project.defaults))}>
      {project.templateLabel ?? 'Use evidence template'}</button>
    {project.observers.map((observer) => {
      const source = expected.find(({ id }) => id === observer.id);
      const defaults = project.defaults.find(({ id }) => id === observer.id);
      return <div className="evidence-source" key={observer.id}>
        <label className="checkbox"><input type="checkbox" checked={Boolean(source)} onChange={(event) => {
          if (event.target.checked && defaults) update([...expected, { ...structuredClone(defaults), fields: {} }]);
          else update(expected.filter(({ id }) => id !== observer.id));
        }} /> {observer.label}</label>
        {source && <>
          <label className="count-input">Expected records<input type="number" min="0" max="100" value={source.count}
            onChange={(event) => replace({ ...source, count: Number(event.target.value) })} /></label>
          <div className="expected-fields">{observer.fields.map((field) => {
            const value = source.fields[field];
            const initial = defaults?.fields[field] ?? '';
            const edit = (next: Scalar) => replace({ ...source, fields: { ...source.fields, [field]: next } });
            return <div className="field-row" key={field}><label className="checkbox"><input type="checkbox" checked={Object.hasOwn(source.fields, field)}
              onChange={(event) => {
                if (event.target.checked) edit(initial);
                else replace({ ...source, fields: Object.fromEntries(Object.entries(source.fields).filter(([name]) => name !== field)) });
              }} /> {field}</label>
              {value !== undefined && (typeof initial === 'boolean'
                ? <select aria-label={`Expected ${field}`} value={String(value)} onChange={(event) => edit(event.target.value === 'true')}>
                  <option>true</option><option>false</option>
                </select>
                : <input aria-label={`Expected ${field}`} value={String(value)} onChange={(event) => edit(event.target.value)} />)}
            </div>;
          })}</div>
        </>}
      </div>;
    })}
  </div>;
}

function ApprovalDetails({ review, project }: { review: Review; project: Project }) {
  const origin = new URL(review.url).origin;
  return <>
    <h3>Approved scope preview</h3>
    <p>Workflow <code>{review.plan.workflowId}</code> · Contract {review.plan.contractRevision}</p>
    <p>{review.plan.objective}</p>
    {project.fixtureNote && <p>{project.fixtureNote}</p>}
    <h3>Reviewed actions</h3>
    <ol>{review.plan.steps.map((step, index) => <li key={index}>
      {actions[step.action]} · {'path' in step ? <code>{origin}{step.path}</code>
        : 'fixture' in step ? <>Fixture <code>{step.fixture}</code> · Input ID <code>{step.inputId}</code>
          {step.action !== 'attach' && (() => {
            const field = (step.action === 'fill' ? project.inputs : project.selects)?.find(({ id }) => id === step.inputId);
            return <> · Selector <code>{field?.selector}</code> · Synthetic value <code>{JSON.stringify(field?.entries.find(({ id }) => id === step.fixture)?.value)}</code></>;
          })()}</>
          : <>Role <code>{step.locator.role}</code> · Exact name <code>{JSON.stringify(step.locator.name)}</code>
            {step.action === 'click' && project.controls?.some(({ name }) => name === step.locator.name) &&
              <> · Registered selector <code>{project.controls.find(({ name }) => name === step.locator.name)?.selector}</code></>}</>}
    </li>)}</ol>
    <h3>Required evidence</h3>
    <ul>{review.plan.expected.map((source) => <li key={source.id}>
      {project.observers.find(({ id }) => id === source.id)?.label} <code>{source.id}</code>
      {' · '}{source.role === 'ui' ? 'Refreshed UI' : 'Independent saved state'} · {source.count} expected
      {Object.entries(source.fields).map(([key, value]) => <span key={key}> · <code>{key} = {JSON.stringify(value)}</code></span>)}
    </li>)}</ul>
    <h3>Authorized browser requests</h3>
    <p>Start URL <code>{review.url}</code></p>
    <ul>{review.pages.map((path) => <li key={path}>Page GET / HEAD <code>{origin}{path}</code></li>)}
      {review.routes.map((route, index) => <li key={index}><code>{route.method} {route.origin}{route.path}{route.query === '*' ? '' : route.query}</code>
        {route.query === '*' ? ' · Query parameters allowed on this read' : ''}</li>)}</ul>
    <details><summary>Same-origin assets and request limits</summary>
      <p>GET and HEAD for {review.staticReads.resourceTypes.join(', ')} resources under these URL prefixes and exact paths.</p>
      <ul>{[...review.staticReads.prefixes.map((prefix) => `${prefix}*`), ...review.staticReads.paths].map((path) =>
        <li key={path}><code>{origin}{path}</code></li>)}</ul>
      <p>Declared GET routes allow HEAD and OPTIONS. A trailing <code>/*</code> on an API route allows one path segment.
        The submit opens one permit for the declared write. Redirects and WebSockets are blocked.</p>
      <p>Journey {review.limits.journeyMs / 1000}s · Saved observer {review.limits.observerMs / 1000}s per source ·
        Submit {review.limits.submitMs / 1000}s · Visibility wait {review.limits.visibleMs / 1000}s</p>
    </details>
  </>;
}

export function Author({ connection, onReports, viewResults, projectEditor, externalMode }: {
  connection: Connection; onReports: (reports: unknown[], labels: unknown, diagnostics: unknown) => void;
  viewResults: () => void; projectEditor?: ReactNode; externalMode?: boolean;
}) {
  const { project } = connection;
  const [url, setUrl] = useState(project.url);
  const [objective, setObjective] = useState(project.objective);
  const [revision, setRevision] = useState(project.contractRevision);
  const [inventory, setInventory] = useState<Inventory>();
  const [provider, setProvider] = useState('deterministic');
  const [draftSource, setDraftSource] = useState('');
  const [preview, setPreview] = useState<Preview>();
  const [plan, setPlan] = useState<Plan>();
  const [review, setReview] = useState<Review>();
  const [resolved, setResolved] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [allowUnverifiedObserver, setAllowUnverifiedObserver] = useState(false);
  const [busy, setBusy] = useState('');
  const [progress, setProgress] = useState('IDLE');
  const [count, setCount] = useState(0);
  const [journeys, setJourneys] = useState<Draft[]>([]);
  const [candidateId, setCandidateId] = useState<string | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [title, setTitle] = useState('Synthetic workflow');
  const [error, setError] = useState('');
  const [newAction, setNewAction] = useState<Step['action']>(project.clicks.length ? 'click' : 'navigate');

  useEffect(() => {
    let alive = true;
    const refresh = () => void command<Status>(connection, 'state', {}).then((result) => {
      if (!alive) return;
      setProgress(result.progress);
      setCount(result.reports.length);
      setJourneys(result.journeys);
      onReports(result.reports, result.labels, result.diagnostics);
      if (result.error) setError(readable(result.error));
    }).catch(() => {});
    refresh();
    const timer = window.setInterval(refresh, 650);
    return () => { alive = false; window.clearInterval(timer); };
  }, [connection, onReports]);

  function clearReview() { setReview(undefined); setConfirmed(false); setAllowUnverifiedObserver(false); }
  function changePlan(change: Partial<Plan>) {
    setPlan((value) => value && { ...value, ...change });
    setResolved(false);
    clearReview();
  }
  function resetDiscovery() {
    setInventory(undefined); setPlan(undefined); setPreview(undefined); setResolved(false); clearReview();
    setDraftId(null); setCandidateId(null);
  }
  async function act(label: string, action: () => Promise<void>) {
    setError(''); setBusy(label);
    try { await action(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Local operation failed'); }
    finally { setBusy(''); }
  }
  function generate(previewId: string | null) {
    clearReview();
    return act('Generating', async () => {
      const generated = await command<{ provider: string; plan: Plan }>(connection, 'generate', { provider, revision, previewId });
      setPlan(generated.plan); setDraftId(null); setCandidateId(null); setDraftSource(generated.provider); setResolved(false); setPreview(undefined); clearReview();
    });
  }
  function reorder(index: number, offset: number) {
    if (!plan) return;
    const steps = [...plan.steps];
    [steps[index], steps[index + offset]] = [steps[index + offset], steps[index]];
    changePlan({ steps });
  }
  function loadCandidate(draft: CandidateDraft, id: string) {
    setPlan(draft.plan); setRevision(draft.plan.contractRevision); setObjective(draft.plan.objective); setUrl(draft.url);
    setInventory(undefined); setPreview(undefined); setTitle(draft.title);
    setDraftId(draft.journeyId); setCandidateId(id); setDraftSource('external'); setResolved(false); clearReview();
  }
  const active = Boolean(busy) || progress !== 'IDLE';
  return <div className="author-body">
    <div className="page-title author-title">{!externalMode && <div><p className="eyebrow">Journey studio</p><h1>Author a workflow</h1>
      <p className="muted">Discover a synthetic application, review a journey, and verify its outcome.</p></div>}
      {count > 0 && <button className="secondary-button" onClick={viewResults}>View results</button>}
    </div>
    <div className="author-status" role="status">{busy || (progress !== 'IDLE' ? readable(progress) : count ? `${count} local ${count === 1 ? 'run' : 'runs'} recorded` : 'Local service ready')}
      {active && <button className="secondary-button" onClick={() => void command<Status>(connection, 'cancel', {})
        .then(({ progress }) => setProgress(progress)).catch(() => setError('Cancellation request failed.'))}>Cancel operation</button>}</div>
    {error && <p className="author-error" role="alert">{error}</p>}
    {externalMode && <>{projectEditor}
      {project.adaptive && <AdaptiveExploration connection={connection} load={loadCandidate} />}
      <ExternalAgent connection={connection} busy={active} load={loadCandidate} /></>}
    <fieldset className={externalMode ? 'author-layout external-editor' : 'author-layout'} disabled={active}
      hidden={externalMode && !candidateId}>
      {!externalMode && <div className="author-context">
        <Card title="Application">
          {projectEditor ?? <label>Project<select value={project.id} onChange={() => resetDiscovery()}><option value={project.id}>{project.name}</option></select></label>}
          <label>Application URL<input type="url" value={url} onChange={(event) => { setUrl(event.target.value); resetDiscovery(); }} /></label>
          <label>Testing objective<textarea maxLength={320} rows={3} value={objective} onChange={(event) => { setObjective(event.target.value); resetDiscovery(); }} /></label>
          <button className="primary-button dark" disabled={!url || !objective.trim()} onClick={() => void act('Discovering', async () => {
            resetDiscovery();
            const result = await command<{ inventory: Inventory }>(connection, 'discover', { id: project.id, url, objective });
            setInventory(result.inventory);
          })}>Discover application</button>
        </Card>
        {inventory && inventory.pages.length > 0 && <Card title="Discovered pages">{inventory.pages.map(({ path, controls, links, forms }) => <details key={path} open>
          <summary>{path}</summary><ul>{controls.map((control, index) => <li key={index}>{control.kind === 'control' ? `${readable(control.role)} · ${control.name}` : `${readable(control.kind)} · ${control.id}`}</li>)}</ul>
          {links.length > 0 && <p className="muted">Links to {links.join(', ')}</p>}
          {forms.length > 0 && <p className="muted">{forms.map(({ method, controls }) => `${method} form · ${controls} controls`).join(', ')}</p>}
        </details>)}</Card>}
        {journeys.length > 0 && <Card title="Saved journeys">{journeys.map((draft) => <div className="author-inline" key={draft.id}>
          <strong>{draft.title}</strong>{['Open', 'Duplicate'].map((action) => <button key={action} type="button" className="secondary-button"
            aria-label={`${action} ${draft.title}`} onClick={() => void act('Opening journey', async () => {
              const reopened = await command<{ plan: Plan; url: string; title: string; candidateId: string | null }>(connection, 'openjourney', { id: draft.id });
              setUrl(reopened.url); setObjective(reopened.plan.objective); setRevision(reopened.plan.contractRevision);
              setPlan(reopened.plan); setInventory(undefined); setDraftSource('saved'); setResolved(false); clearReview();
              setDraftId(action === 'Open' ? draft.id : null);
              setCandidateId(action === 'Open' ? reopened.candidateId : null);
              setTitle(action === 'Open' ? reopened.title : `${reopened.title.slice(0, 58)} copy`);
            })}>{action}</button>)}
        </div>)}</Card>}
      </div>}
      <div className="author-editor">
        <Card title="Draft journey">
          <div className="author-inline">{!externalMode && <label>Planner<select value={provider} onChange={(event) => { setProvider(event.target.value); setPreview(undefined); }}>
            <option value="deterministic">Deterministic · Local</option><option value="anthropic" disabled={!connection.model}>Anthropic{connection.model ? '' : ' · Unconfigured'}</option>
          </select></label>}
          <label>Contract revision<input pattern="r[1-9][0-9]{0,5}" value={revision} onChange={(event) => {
            setRevision(event.target.value); setPreview(undefined); changePlan({ contractRevision: event.target.value });
          }} /></label></div>
          {!externalMode && <button className="primary-button dark" disabled={!inventory || !/^r[1-9]\d{0,5}$/u.test(revision)}
            onClick={() => provider === 'deterministic' ? void generate(null) : void act('Preparing model input', async () => {
              setPreview(await command<Preview>(connection, 'preview', { revision }));
            })}>{provider === 'deterministic' ? 'Generate draft' : 'Review model input'}</button>}
          {preview && <div className="review-box"><h3>Send to {preview.model}</h3>
            <p className="muted">Review the exact objective and application metadata before sending. Use synthetic, non-sensitive text.</p>
            <pre>{preview.instruction}{'\n\n'}{JSON.stringify(preview.input, null, 2)}</pre>
            <button className="primary-button dark" onClick={() => void generate(preview.id)}>Send reviewed input</button>
          </div>}
        </Card>
        {plan && <>
          <Card title="Journey steps">
            <p className="muted">{draftSource === 'deterministic' ? 'Deterministic draft' : draftSource === 'saved' ? 'Saved draft' :
              draftSource === 'external' ? `Editing agent candidate ${candidateId?.slice(0, 8)}` : 'Anthropic draft'} · Uses registered actions and at most one approved submit.</p>
            <ol className="step-list">{plan.steps.map((step, index) => <li key={index}>
              <div className="step-fields"><StepEditor step={step} project={project} update={(updated) => changePlan({ steps: plan.steps.map((entry, i) => i === index ? updated : entry) })} /></div>
              <div className="step-buttons">
                <button type="button" className="secondary-button" aria-label={`Move step ${index + 1} up`} disabled={index === 0} onClick={() => reorder(index, -1)}>↑</button>
                <button type="button" className="secondary-button" aria-label={`Move step ${index + 1} down`} disabled={index === plan.steps.length - 1} onClick={() => reorder(index, 1)}>↓</button>
                <button type="button" className="secondary-button" aria-label={`Remove step ${index + 1}`} onClick={() => changePlan({ steps: plan.steps.filter((_, i) => i !== index) })}>Remove</button>
              </div>
            </li>)}</ol>
            <div className="author-inline"><label>New action<select value={newAction} onChange={(event) => setNewAction(event.target.value as Step['action'])}>
              {available(project).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
              <button className="secondary-button" disabled={plan.steps.length >= 16} onClick={() => changePlan({ steps: [...plan.steps, newStep(newAction, project)] })}>Add step</button>
            </div>
            <details><summary>Draft requirements</summary><ul>{[...plan.preconditions, ...plan.uiOutcomes, ...plan.savedEvidence, ...plan.unknowns].map((item, index) => <li key={index}>{item}</li>)}</ul></details>
          </Card>
          <Card title="Evidence contract">
            <EvidenceEditor project={project} expected={plan.expected} update={(expected) => changePlan({ expected })} />
          </Card>
          <Card title="Save journey">
            <label>Journey name<input value={title} maxLength={64} onChange={(event) => setTitle(event.target.value)} /></label>
            <button className="secondary-button" disabled={!title.trim()} onClick={() => void act('Saving journey', async () => {
              const result = await command<{ id: string }>(connection, 'savejourney', { id: draftId, title, plan, ...(candidateId ? { candidateId } : {}) });
              setDraftId(result.id); clearReview();
            })}>Save journey</button>
          </Card>
          <Card title="Review and execute">
            <label className="checkbox"><input type="checkbox" checked={resolved} onChange={(event) => { setResolved(event.target.checked); clearReview(); }} />
              I resolved the draft requirements and reviewed the evidence sources.</label>
            <button className="secondary-button" disabled={!resolved || !plan.expected.some(({ role }) => role === 'ui') || !plan.expected.some(({ role }) => role === 'saved')}
              onClick={() => void act('Preparing approval', async () => {
                clearReview();
                const result = await command<Review>(connection, 'review', { plan, resolved,
                  ...(candidateId ? { candidateId, journeyId: draftId } : {}) });
                setReview(result);
                if (result.journeyId) setDraftId(result.journeyId);
              })}>Prepare approval</button>
            {review && <div className="review-box">
              <ApprovalDetails review={review} project={project} />
              {review.observerPreflight && <p role="status">{observerMessages[review.observerPreflight]}</p>}
              {review.observerPreflight && !['READY', 'MARKER_PRESENT'].includes(review.observerPreflight) &&
                <label className="checkbox"><input type="checkbox" checked={allowUnverifiedObserver}
                  onChange={(event) => setAllowUnverifiedObserver(event.target.checked)} />
                  I authorize an unverified test even though the saved-state observer failed its preflight.</label>}
              <label className="checkbox"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
                I approve these actions and this evidence contract for a synthetic run.</label>
              <button className="primary-button dark" disabled={!confirmed || review.observerPreflight === 'MARKER_PRESENT' ||
                Boolean(review.observerPreflight && review.observerPreflight !== 'READY' && !allowUnverifiedObserver)}
              onClick={() => void act('Starting execution', async () => {
                const result = await command<Status>(connection, 'execute', { id: review.id, approved: confirmed,
                  ...(allowUnverifiedObserver && { allowUnverifiedObserver: true }) });
                setProgress(result.progress);
                if (result.blockedObserver) {
                  setReview({ ...review, observerPreflight: result.blockedObserver });
                  setConfirmed(false);
                  setAllowUnverifiedObserver(false);
                } else clearReview();
              })}>Approve and execute</button>
            </div>}
          </Card>
        </>}
      </div>
    </fieldset>
  </div>;
}
