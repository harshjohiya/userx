import { useEffect, useState, type FormEvent } from 'react';
import { command, type Connection } from './author';
import { observerMessages, type ObserverCode } from './observer-preflight';

type Control = { page: string; role: string; name: string; target?: string; submit?: boolean; disabled?: boolean };
type Resource = { path: string; type: string };
type Field = { page: string; name: string; selector: string; required: boolean };
type Catalog = { pages: string[]; suggestedPages: string[]; controls: Control[]; fields: Field[]; resources: Resource[];
  authenticatedBoundary?: boolean; redirects?: number; forms?: { method: string; path: string | null; page: string }[];
  signals?: { page: string; selector: string; text: string }[] };
type Scalar = string | number | boolean | null;
type Config = { isolated: boolean; persona: string; external: boolean; pages: string[]; reads: Resource[];
  controls: (Control & { interaction: string })[]; goal: Control; completion?: { role: string; name: string } | null;
  write: { path: string; fields: { selector: string; value: string }[] } | null;
  ui: { selector: string; text: string; count: number };
  saved: { path: string; collection: string; markerField: string; markerValue: string; count: number; complete: boolean;
    fields: { name: string; value: Scalar }[]; auth: { cookie: string; environment: string } | null } | null };
type State = { current: { revision: number; config: Config } | null; revisions: { revision: number; at: string; config: Config }[];
  proposals: Catalog | null; mapId: string | number | null; assistantAvailable: boolean; emerging: Catalog | null;
  boundaries: { paths: string[]; reads: string[]; scripts: boolean } };
type AssistantContext = { contextId: string; objective: string;
  controls: { label: string; role: string; page: string; interactions: string[] }[];
  inputs: { label: string; page: string; kinds: string[]; required: boolean }[];
  reads: (Resource & { approvedForDiscovery: boolean })[];
  forms: { method: string; path: string | null; page: string; fields: number }[];
  signals: { page: string; text: string }[] };
type Proposal = { id: string; goal: Control & { interaction: string }; completion: Control | null; reads: Resource[];
  writePath: string; inputs: { selector: string; label: string; value: string }[];
  ui: { selector: string; text: string } | null; possibleObserver: string | null };
type Review = { reviewId: string; revision: number; config: Config; url: string };
const key = ({ page, role, name }: Control) => JSON.stringify([page, role, name]);
const routeKey = ({ path, type }: Resource) => type + ' ' + path;
const unique = <T,>(entries: T[], identify: (entry: T) => string) => [...new Map(entries.map((entry) => [identify(entry), entry])).values()];
const lines = (value: string) => value.split(/\s+/u).filter(Boolean);
const observerField = /^[a-z][a-z0-9-]{0,63}$/u;
const readForm = (values: FormData, name: string) => String(values.get(name) ?? '').trim();

function savedConfig(values: FormData): Config['saved'] {
  const read = (name: string) => readForm(values, name);
  const path = read('saved-path');
  if (!path) {
    if (values.has('complete') || ['collection', 'marker-field', 'marker-value', 'field-names', 'saved-cookie', 'saved-env'].some(read)) {
      throw new Error('Enter the saved-state API path or clear the remaining observer settings.');
    }
    return null;
  }
  const fields = read('field-names').split(/\r?\n/u).filter((line) => line.trim()).map((line) => {
    const position = line.indexOf('=');
    if (position < 1) throw new Error('Enter one comparison per line using field=JSON value.');
    const name = line.slice(0, position).trim();
    if (!observerField.test(name)) {
      throw new Error('Comparison field names must start with a lowercase letter and use only lowercase letters, numbers or hyphens.');
    }
    try { return { name, value: JSON.parse(line.slice(position + 1)) as Scalar }; }
    catch { throw new Error('Enter a valid JSON value for each field comparison.'); }
  });
  return { path, collection: read('collection'), markerField: read('marker-field'), markerValue: read('marker-value'),
    count: read('saved-count') ? Number(read('saved-count')) : -1, complete: values.has('complete'), fields, auth: read('saved-cookie') || read('saved-env')
      ? { cookie: read('saved-cookie'), environment: read('saved-env') } : null };
}

function ConfigurationSummary({ review, fields, observer }: { review: Review; fields: Field[]; observer?: ObserverCode }) {
  const { config } = review;
  const interactionLabel: Record<string, string> = { observe: 'Observe', read: 'Use read-only', mutation: 'Propose one write with' };
  return <>
    <p>Discover at <code>{review.url}</code> as a {config.persona} user. The goal is <strong>{config.goal.name}</strong>.</p>
    <ul>{config.controls.map((control) => <li key={key(control)}>{interactionLabel[control.interaction]} {control.name} on {control.page}.</li>)}</ul>
    <p>Allow reads on {config.pages.join(', ')}{config.reads.length ? ' and the following exact resource paths.' : '.'}</p>
    {!!config.reads.length && <ul>{config.reads.map((resource) => <li key={routeKey(resource)}><code>GET {resource.path}</code> ({resource.type})</li>)}</ul>}
    {config.write && <>
      <p>Allow one <code>POST {config.write.path}</code> in a separately approved run.</p>
      {!!config.write.fields.length && <ul>{config.write.fields.map(({ selector, value }) => <li key={selector}>
        {fields.find((field) => field.selector === selector)?.name ?? selector} gets <code>{value}</code>.
      </li>)}</ul>}
    </>}
    {config.completion && <p>Wait for {config.completion.name} after the action.</p>}
    <p>After refresh, expect {config.ui.count} visible matches for <strong>{config.ui.text}</strong>.</p>
    {config.saved ? <p>Check <code>GET {config.saved.path}</code> independently for {config.saved.count} saved matches of the synthetic marker.</p>
      : <p>The saved-state check is unconfigured. The result may be INCONCLUSIVE.</p>}
    {observer && <p>{observerMessages[observer]}</p>}
    {config.external && <p>Enable the MCP connection for this project. Journey context is shared separately.</p>}
    <details><summary>Selectors and observer settings</summary>
      <p>Visible result selector <code>{config.ui.selector}</code></p>
      {config.saved && <>
        <p>Collection {config.saved.collection || 'top-level array'}. Match <code>{config.saved.markerField} = {config.saved.markerValue}</code>.</p>
        {config.saved.fields.map(({ name, value }) => <p key={name}>Expect <code>{name} = {JSON.stringify(value)}</code>.</p>)}
        {config.saved.auth && <p>Server-side credential <code>{config.saved.auth.environment}</code> supplies the <code>{config.saved.auth.cookie}</code> cookie.</p>}
      </>}
    </details>
  </>;
}

export function GenericRegistration({ connection, select }: {
  connection: Connection; select: (id: string, options?: Connection) => Promise<void>;
}) {
  const [state, setState] = useState<State>();
  const [catalog, setCatalog] = useState<Catalog>();
  const [mapId, setMapId] = useState<string | number>();
  const [readPaths, setReadPaths] = useState('');
  const [pages, setPages] = useState('');
  const [scripts, setScripts] = useState(false);
  const [controls, setControls] = useState<Record<string, string>>({});
  const [resources, setResources] = useState<string[]>([]);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [goal, setGoal] = useState('');
  const [writePath, setWritePath] = useState('');
  const [ui, setUi] = useState({ selector: '', text: '' });
  const [completion, setCompletion] = useState('');
  const [assistant, setAssistant] = useState<AssistantContext>();
  const [shared, setShared] = useState(false);
  const [copied, setCopied] = useState(false);
  const [proposal, setProposal] = useState<Proposal>();
  const [manual, setManual] = useState(false);
  const [review, setReview] = useState<Review>();
  const [observer, setObserver] = useState<ObserverCode>();
  const [error, setError] = useState('');
  const [issues, setIssues] = useState<string[]>([]);
  const [busy, setBusy] = useState('');
  const current = state?.current?.config;
  const project = connection.project;
  const id = project.id;
  const prompt = assistant && `Use UserX MCP to read configuration context ${assistant.contextId} for project ${id}. Propose the goal, exact read routes, synthetic inputs and possible evidence from those references. Submit the configuration proposal for human review.`;
  useEffect(() => {
    let mounted = true;
    void command<State>(connection, 'genericconfig', {}).then((data) => {
      if (!mounted) return;
      setState(data);
      setCatalog(data.proposals ?? undefined);
      setMapId(data.mapId ?? undefined);
      setPages((data.current?.config.pages ?? data.boundaries.paths).join('\n'));
      setReadPaths(data.boundaries.reads.filter((entry) => !entry.includes('?')).join('\n'));
      setScripts(data.boundaries.scripts);
      if (data.current) {
        setManual(true);
        setControls(Object.fromEntries(data.current.config.controls.map((entry) => [key(entry), entry.interaction])));
        setResources(data.current.config.reads.map(routeKey));
        setInputs(Object.fromEntries((data.current.config.write?.fields ?? []).map(({ selector, value }) => [selector, value])));
        setGoal(key(data.current.config.goal));
        setWritePath(data.current.config.write?.path ?? '');
        setUi({ selector: data.current.config.ui.selector, text: data.current.config.ui.text });
        const completed = data.current.config.controls.find(({ role, name }) =>
          role === data.current?.config.completion?.role && name === data.current?.config.completion?.name);
        if (completed) setCompletion(key(completed));
      }
    }).catch((cause) => { if (mounted) setError(cause.message); });
    return () => { mounted = false; };
  }, [connection]);
  const visible = unique([...(current?.controls ?? []), ...(catalog?.controls ?? []), ...(state?.emerging?.controls ?? [])], key);
  const available = unique([...(current?.reads ?? []), ...(catalog?.resources ?? []), ...(state?.emerging?.resources ?? [])], routeKey);
  const fields = unique([
    ...(current?.write?.fields ?? []).map(({ selector }) => ({ selector, page: current?.controls.find(({ interaction }) => interaction === 'mutation')?.page ?? '/', name: selector, required: true })),
    ...(catalog?.fields ?? []), ...(state?.emerging?.fields ?? []),
  ], ({ page, selector }) => page + selector);
  const allowedPages = [...new Set([...(current?.pages ?? []), ...(catalog?.pages ?? [])])]
    .filter((path) => lines(pages).includes(path));
  const choices = visible.filter((entry) => controls[key(entry)]);
  const writes = choices.filter((entry) => controls[key(entry)] === 'mutation');
  const undiscovered = available.filter(({ path, type }) => !lines(readPaths).includes(path) || (type === 'script' && !scripts));
  const edit = () => { setReview(undefined); setIssues([]); };
  const act = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(label);
    setError('');
    try { await fn(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Local operation failed'); }
    finally { setBusy(''); }
  };
  const discover = (loadResources = false) => void act('Discovering application', async () => {
    edit();
    setAssistant(undefined);
    setShared(false);
    setCopied(false);
    setProposal(undefined);
    const reads = [...new Set([...lines(readPaths), ...(loadResources ? undiscovered.map(({ path }) => path) : [])])];
    const render = scripts || (loadResources && undiscovered.some(({ type }) => type === 'script'));
    const result = await command<{ catalog: Catalog; mapId: string }>(connection,
      'genericdiscover', { paths: lines(pages), reads, scripts: render });
    setReadPaths(reads.join('\n'));
    setScripts(render);
    setMapId(result.mapId);
    setCatalog(result.catalog);
  });
  const loadProposal = () => void act('Checking for an assistant proposal', async () => {
    const result = await command<{ proposal: Proposal | null; shared: boolean }>(connection, 'genericassistantstatus',
      { contextId: assistant?.contextId });
    setShared(result.shared);
    if (!result.proposal) throw new Error(result.shared ? 'The assistant has not submitted a proposal yet.' : 'The shared context expired. Preview and share a fresh context.');
    const draft = result.proposal;
    edit();
    setProposal(draft);
    setManual(false);
    setControls({ [key(draft.goal)]: draft.goal.interaction, ...(draft.completion && { [key(draft.completion)]: 'observe' }) });
    setResources(draft.reads.map(routeKey));
    setGoal(key(draft.goal));
    setInputs(Object.fromEntries(draft.inputs.map(({ selector, value }) => [selector, value])));
    setWritePath(draft.writePath);
    setUi(draft.ui ?? { selector: '', text: '' });
    setCompletion(draft.completion ? key(draft.completion) : '');
  });
  const testObserver = (form: HTMLFormElement) => {
    const values = new FormData(form);
    void act('Testing observer connection', async () => {
      setObserver(undefined);
      const saved = savedConfig(values);
      if (!saved) throw new Error('Enter a read-only API path before testing the observer.');
      if (!saved.complete || !values.has('isolated')) throw new Error('Confirm the authorized read and isolated test application before testing the observer.');
      const { code } = await command<{ code: ObserverCode }>(connection, 'genericobserver', { saved, isolated: true });
      setObserver(code);
    });
  };
  const prepare = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const read = (name: string) => readForm(values, name);
    void act('Preparing configuration review', async () => {
      const terminal = choices.find((control) => key(control) === goal);
      if (!terminal) throw new Error('Choose a goal control and include it in the configuration.');
      if (writes.length > 1) throw new Error('Choose at most one write control.');
      const completion = choices.find((entry) => key(entry) === read('completion'));
      const locator = ({ page, role, name }: Control) => ({ page, role, name });
      const config = {
        isolated: values.has('isolated'), persona: read('persona'), external: values.has('external'), pages: allowedPages,
        reads: available.filter((resource) => resources.includes(routeKey(resource))),
        controls: choices.map((control) => ({ ...locator(control), interaction: controls[key(control)],
          ...(control.target ? { target: control.target } : {}) })),
        goal: locator(terminal), completion: completion ? { role: completion.role, name: completion.name } : null,
        write: writes.length ? { path: read('write-path'), fields: fields.filter(({ page, selector }) => page === writes[0].page && inputs[selector])
          .map(({ selector }) => ({ selector, value: inputs[selector] })) } : null,
        ui: { selector: read('ui-selector'), text: read('ui-text'), count: read('ui-count') ? Number(read('ui-count')) : -1 },
        saved: savedConfig(values),
      };
      const result = await command<Review | { issues: string[] }>(connection, 'genericreview', {
        mapId, config, ...(proposal && { proposalId: proposal.id }),
      });
      if ('issues' in result) setIssues(result.issues);
      else { setIssues([]); setReview(result); }
    });
  };
  return <section className="panel adaptive-panel" aria-labelledby="generic-heading">
    <div className="panel-heading"><div><h2 id="generic-heading">{current ? 'Application permissions and evidence' : 'Application onboarding'}</h2>
      <p className="muted">{project.name} / {project.objective}</p></div></div>
    <div className="adaptive-body">
      {busy && <p role="status">{busy} {busy === 'Discovering application' && <button className="secondary-button"
        onClick={() => void command(connection, 'cancel', {})}>Cancel discovery</button>}</p>}
      {error && <p className="author-error" role="alert">{error}</p>}
      {!!issues.length && <div className="author-error" role="alert"><p>Complete these settings to review the configuration.</p>
        <ul>{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul></div>}
      {state?.current && <button type="button" className="secondary-button" disabled={Boolean(busy)}
        onClick={() => void act('Refreshing local proposals', async () => {
          setState(await command<State>(connection, 'genericconfig', {}));
        })}>Refresh newly discovered controls</button>}
      {state?.current && <details><summary>Approved revision {state.current.revision} / {state.revisions.length} saved revisions</summary>
        {state.revisions.map(({ revision, at, config }) => <details key={revision}>
          <summary>Revision {revision} / {new Date(at).toLocaleString()}</summary><pre>{JSON.stringify(config, null, 2)}</pre>
        </details>)}</details>}
      <fieldset disabled={Boolean(busy)}>
        <h3>Discover within an isolated environment</h3>
        <p>Review the origin and each document or resource before loading it. Discovery blocks writes and redirects.</p>
        <details><summary>Advanced discovery boundaries</summary>
          <label>Discovery pages<textarea rows={2} value={pages} onChange={(event) => { edit(); setPages(event.target.value); }} /></label>
          <label>Discovery resource paths<textarea rows={2} value={readPaths} onChange={(event) => setReadPaths(event.target.value)} /></label>
          <label className="checkbox"><input type="checkbox" checked={scripts} onChange={(event) => setScripts(event.target.checked)} />Render scripts from the exact reviewed paths</label>
        </details>
        {state?.emerging?.suggestedPages.filter((path) => !lines(pages).includes(path)).map((path) => <button type="button"
          className="secondary-button" key={path} onClick={() => setPages([...lines(pages), path].join('\n'))}>Review newly visible page {path}</button>)}
        <button type="button" className="secondary-button" onClick={() => discover()}>Discover with these read boundaries</button>
        {catalog && <div className="review-box"><h4>Discovery proposals</h4>
          {Boolean(catalog.redirects) && <p>A redirect was blocked. Check the authorized start page and synthetic session.</p>}
          {catalog.authenticatedBoundary && <p>A route requires authorization. Use a scoped synthetic session.</p>}
          {catalog.suggestedPages.filter((path) => !lines(pages).includes(path)).map((path) => <button type="button" className="secondary-button"
            key={path} onClick={() => setPages([...lines(pages), path].join('\n'))}>Propose page {path}</button>)}
          <ul>{available.map((resource) => <li key={routeKey(resource)}><code>{routeKey(resource)}</code>
            {undiscovered.includes(resource) && ' · review for discovery'}</li>)}</ul>
          {!!undiscovered.length && lines(readPaths).length + new Set(undiscovered.filter(({ path }) => !lines(readPaths).includes(path))
            .map(({ path }) => path)).size <= 20 && <div>
            <p>This pass would load the resources marked for review. Eligible scripts run under the same read boundary.</p>
            <button type="button" className="secondary-button" onClick={() => discover(true)}>Approve listed reads and discover again</button>
          </div>}
          {catalog.forms?.map(({ path, method, page }, index) => <p key={index}>Form on {page} / declared {method} {path ?? '(destination not a supported exact path)'}</p>)}
          {!!catalog.signals?.length && <details><summary>Potential visible signals</summary>
            <ul>{catalog.signals.map(({ page, selector, text }) => <li key={page + selector}>{text} on {page}</li>)}</ul>
          </details>}
          {!visible.length && <p>Review the proposed script paths and run discovery again to render client-side controls.</p>}
        </div>}
        {!!visible.length && catalog && state?.assistantAvailable && <div className="review-box">
          <h3>Draft with an MCP assistant</h3>
          <p>Share the observed controls, inputs, routes and signals after reviewing what the assistant can see.</p>
          {!assistant && <button type="button" className="secondary-button" onClick={() => void act('Preparing assistant context', async () => {
            const result = await command<{ context: AssistantContext }>(connection, 'genericassistantpreview', { mapId });
            setAssistant(result.context);
          })}>Preview assistant context</button>}
          {assistant && <>
            <p>{assistant.objective}</p>
            <ul>
              {assistant.controls.map(({ page, label, role }, i) => <li key={'control-' + i}>{label} ({role}, {page})</li>)}
              {assistant.inputs.map(({ label, page, required }, i) => <li key={'input-' + i}>{label} input on {page}{required ? ' (required)' : ''}</li>)}
              {assistant.reads.map((resource) => <li key={routeKey(resource)}>GET {resource.path} ({resource.type})</li>)}
              {assistant.forms.map(({ method, path, page }, i) => <li key={'form-' + i}>{method} form on {page}{path ? ' targeting ' + path : ''}</li>)}
              {assistant.signals.map(({ page, text }, i) => <li key={'signal-' + i}>Visible on {page} — {text}</li>)}
            </ul>
            {!shared && !proposal && <button type="button" className="primary-button dark" onClick={() => void act('Sharing reviewed context', async () => {
              await command(connection, 'genericassistantshare', { contextId: assistant.contextId });
              setShared(true);
            })}>Share reviewed assistant context</button>}
            {shared && <>
              <p>Ask your connected MCP assistant to use the UserX configuration tools for project <code>{id}</code> and context <code>{assistant.contextId}</code>.</p>
              {prompt && <button type="button" className="secondary-button" onClick={() => void act('Copying assistant prompt', async () => {
                await navigator.clipboard.writeText(prompt);
                setCopied(true);
              })}>Copy assistant prompt</button>}
              {copied && <p role="status">Assistant prompt copied.</p>}
              <button type="button" className="secondary-button" onClick={loadProposal}>Load assistant proposal</button>
            </>}
            <button type="button" className="secondary-button" onClick={() => void act('Closing assistant context', async () => {
              await command(connection, 'genericassistantrevoke', { contextId: assistant.contextId });
              setShared(false); setAssistant(undefined); setCopied(false); setProposal(undefined); edit();
            })}>Close assistant context</button>
          </>}
        </div>}
        {!!visible.length && !manual && !proposal && <button type="button" className="secondary-button" onClick={() => setManual(true)}>Configure manually</button>}
        {!!visible.length && (manual || proposal) && <form noValidate onSubmit={prepare} onChange={() => { edit(); setObserver(undefined); }} className="generic-form">
          <h3>Approve interactions and routes</h3>
          {proposal && <p>Assistant draft for <strong>{proposal.goal.name}</strong>. Review the inputs and complete the evidence settings.</p>}
          <label className="checkbox"><input name="external" type="checkbox" defaultChecked={current?.external} />Enable the local MCP connection for this application</label>
          <details open={manual}><summary>Interaction permissions and exact read routes</summary>
            <label>Default persona<select name="persona" defaultValue={current?.persona ?? 'first-time'}><option value="first-time">First-time user</option>
              <option value="non-technical">Non-technical user</option><option value="experienced">Experienced user</option></select></label>
          {visible.map((entry) => <label key={key(entry)}>{entry.name} ({entry.role}, {entry.page})
            <select aria-label={'Permission for ' + entry.name} value={controls[key(entry)] ?? ''} onChange={(event) => {
              setReview(undefined);
              setControls({ ...controls, [key(entry)]: event.target.value });
            }}>
              <option value="">Exclude</option><option value="observe">Observe</option>
              {!entry.submit && ['button', 'tab', 'menuitem', 'link'].includes(entry.role) && <option value="read">Approved read interaction</option>}
              {entry.role === 'button' && <option value="mutation">Single write proposal</option>}
            </select></label>)}
          <label>Goal control<select required value={goal} onChange={(event) => { setReview(undefined); setGoal(event.target.value); }}>
            <option value="">Choose a reviewed control</option>
            {choices.map((entry) => <option key={key(entry)} value={key(entry)}>{entry.name} ({entry.page})</option>)}
          </select></label>
          {!!available.length && <div className="review-box"><h4>Exact read routes</h4>
            {available.map((resource) => <label className="checkbox" key={routeKey(resource)}>
              <input type="checkbox" checked={resources.includes(routeKey(resource))} onChange={(event) => {
                setReview(undefined);
                setResources(event.target.checked ? [...resources, routeKey(resource)] : resources.filter((value) => value !== routeKey(resource)));
              }} />Approve {routeKey(resource)}</label>)}</div>}
          </details>
          {!!writes.length && <div className="review-box"><h4>Single write</h4>
            <label>Approved POST path<input name="write-path" value={writePath} onChange={(event) => setWritePath(event.target.value)} placeholder="/api/records" /></label>
            {fields.filter(({ page }) => page === writes[0].page).map(({ name, selector }) => <label key={selector}>Synthetic input for {name}
              <input value={inputs[selector] ?? ''} onChange={(event) => { setReview(undefined); setInputs({ ...inputs, [selector]: event.target.value }); }} /></label>)}
          </div>}
          <h3>Configure evidence</h3>
          <details open={manual || !proposal?.ui?.selector}><summary>Refreshed UI selector and completion signal</summary>
          <label>Visible completion signal<select name="completion" value={completion} onChange={(event) => setCompletion(event.target.value)}>
            <option value="">Use the refreshed result check</option>
            {choices.filter(({ role }) => ['heading', 'button', 'link', 'textbox'].includes(role)).map((entry) =>
              <option key={key(entry)} value={key(entry)}>{entry.name}</option>)}
          </select></label>
          <div className="review-box"><h4>Refreshed UI</h4>
            <label>Visible result selector<input name="ui-selector" value={ui.selector} onChange={(event) => setUi({ ...ui, selector: event.target.value })} placeholder=".record-title" /></label>
            <label>Exact visible text<input name="ui-text" maxLength={150} value={ui.text} onChange={(event) => setUi({ ...ui, text: event.target.value })} /></label>
            <label>Expected UI count<input name="ui-count" type="number" min="0" max="100" defaultValue={current?.ui.count ?? 1} required /></label>
          </div>
          </details>
          {proposal?.possibleObserver && <p>Potential read to investigate <code>{proposal.possibleObserver}</code>. Verify its access, scope and response before configuring it as evidence.</p>}
          <details open={manual}><summary>Independent saved-state observer</summary><div className="review-box">
            <label>Read-only API path<input name="saved-path" placeholder="/api/records" defaultValue={current?.saved?.path} /></label>
            <label>JSON array property<input name="collection" defaultValue={current?.saved?.collection} placeholder="Leave blank for a top-level array" /></label>
            <label>Synthetic marker field<input name="marker-field" defaultValue={current?.saved?.markerField} /></label>
            <label>Synthetic marker value<input name="marker-value" defaultValue={current?.saved?.markerValue} /></label>
            <label>Expected saved record count<input name="saved-count" type="number" min="0" max="100" defaultValue={current?.saved?.count ?? 1} /></label>
            <label>Field comparisons<textarea name="field-names" rows={2} placeholder={'completed=false\npriority="high"'}
              defaultValue={current?.saved?.fields.map(({ name, value }) => name + '=' + JSON.stringify(value)).join('\n')} /></label>
            <details><summary>Separate read-only credentials</summary>
              <label>Observer cookie name<input name="saved-cookie" defaultValue={current?.saved?.auth?.cookie} /></label>
              <label>Observer environment variable<input name="saved-env" defaultValue={current?.saved?.auth?.environment} /></label></details>
            <label className="checkbox"><input name="complete" type="checkbox" defaultChecked={current?.saved?.complete} />This explicitly authorized read returns all matching records and is independent of the write response</label>
            <button type="button" className="secondary-button"
              onClick={(event) => { if (event.currentTarget.form) testObserver(event.currentTarget.form); }}>Test observer connection</button>
            {observer && <p role="status">{observerMessages[observer]}</p>}
            <p>Leave the path blank when no independent read is available. The business result will be INCONCLUSIVE.</p>
          </div></details>
          <label className="checkbox"><input name="isolated" type="checkbox" required />This is an authorized, isolated application with synthetic accounts and test data</label>
          <button className="secondary-button" type="submit">Review application configuration</button>
        </form>}
      </fieldset>
      {review && <div className="review-box"><h3>Review revision {review.revision}</h3>
        <ConfigurationSummary review={review} fields={fields} observer={observer} />
        <button type="button" className="primary-button dark" disabled={Boolean(busy)} onClick={() => void act('Saving application', async () => {
          const next = await command<Connection>(connection, 'genericsave', { reviewId: review.reviewId });
          await select(id, next);
          setReview(undefined);
        })}>Approve and save application</button>
      </div>}
    </div>
  </section>;
}
