import { useEffect, useState } from 'react';
import { command, type Connection, type Plan } from './author';

type Action = { ref: string; step: Plan['steps'][number] };
type Candidate = { id: string; contextId: string; actions: Action[]; hypotheses: string[]; cleared: boolean;
  approvalRequested: boolean; exploration: { sessionId: string } | null; historyShared: boolean; canClear: boolean; journeyId: string | null; state: string; humanModified: boolean;
  execution: { runId: string; verdict: string | null } | null;
  assessments: { ref: string; role: string; status: string; reason: string }[] };
type AgentState = { enabled: boolean; lastSeen: string | null; reviewed: boolean; inputMode: string | null;
  preview: { contextId: string; objective: string; actions: Action[] } | null; candidates: Candidate[];
  validation: { valid: boolean; code: string } | null };
export type CandidateDraft = { plan: Plan; url: string; title: string; journeyId: string | null };
const stages = ['Connect agent', 'Share context', 'Generate journey', 'Review', 'Approve', 'Execute', 'Results'];
function currentStage(candidate: Candidate | undefined, reviewed: boolean | undefined, connected: boolean) {
  switch (candidate?.state) {
    case 'APPROVAL_READY': return 4;
    case 'EXECUTING': case 'CANCELLING': return 5;
    case 'COMPLETED': case 'CANCELLED': case 'INTERRUPTED': case 'EXECUTION_FAILED': return 6;
    case undefined: return reviewed ? 2 : connected ? 1 : 0;
    default: return 3;
  }
}

const hypotheses: Record<string, string> = {
  COMPLETION_FEEDBACK_REQUIRES_CHECK: 'Check the workflow’s completion feedback.',
  SAVED_STATE_REQUIRES_CHECK: 'Check the result with the independent saved-state observer.',
  REQUIRED_ACTION_UNRESOLVED: 'Review the journey for a missing required action.',
};

export function ExternalAgent({ connection, busy, load }: {
  connection: Connection; busy: boolean; load: (draft: CandidateDraft, candidateId: string) => void;
}) {
  const [state, setState] = useState<AgentState>();
  const [selected, setSelected] = useState('');
  const [pending, setPending] = useState(false);
  const [mode, setMode] = useState<string>();
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    let timer: number;
    const refresh = async () => {
      try {
        const agent = await command<AgentState>(connection, 'externalstate', {});
        if (active) setState(agent);
      } catch { /* retry transient local service failures */ }
      if (active) timer = window.setTimeout(refresh, 700);
    };
    void refresh();
    return () => { active = false; window.clearTimeout(timer); };
  }, [connection]);
  const act = async (fn: () => Promise<unknown>) => {
    setPending(true); setError('');
    try { await fn(); setState(await command<AgentState>(connection, 'externalstate', {})); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Local operation failed'); }
    finally { setPending(false); }
  };
  const { project } = connection;
  const inputMode = mode ?? state?.inputMode ?? 'structural';
  const preview = state?.preview;
  const candidate = state?.candidates.find(({ id }) => id === selected) ??
    (preview ? state?.candidates.find(({ contextId }) => contextId === preview.contextId) : state?.candidates[0]);
  const binding = candidate && { contextId: candidate.contextId, candidateId: candidate.id };
  const recent = state?.lastSeen && Date.now() - Date.parse(state.lastSeen) < 120_000;
  const stage = currentStage(candidate, state?.reviewed, Boolean(recent || preview));
  return <section className="panel external-agent" aria-labelledby="external-title">
    <div className="panel-heading"><div><h2 id="external-title">External AI Agent</h2><p role="status" className="muted">
      {state === undefined ? 'Checking local service' : !state.enabled ? 'Agent access disabled for this project' :
        recent ? 'Agent active recently' : state.lastSeen ? 'Agent inactive' : 'Waiting for an MCP client'}</p></div></div>
    <ol className="external-stages" aria-label="External agent workflow">{stages.map((label, index) =>
      <li key={label} aria-current={index === stage ? 'step' : undefined}>{label}</li>)}</ol>
    <fieldset className="external-controls" disabled={busy || pending}>
      {error && <p className="author-error" role="alert">{error}</p>}
      <fieldset className="author-inline" disabled={!state?.enabled}>
        <label>Context detail<select value={inputMode} onChange={(event) => setMode(event.target.value)}>
          <option value="structural">Structural aliases</option><option value="semantic">Reviewed synthetic labels</option>
        </select></label>
        <button className="secondary-button" onClick={() => void act(async () => {
          setSelected('');
          await command(connection, 'discover', { id: project.id, url: project.url, objective: project.objective });
          await command(connection, 'externalpreview', { mode: inputMode });
        })}>Discover and preview context</button>
        {preview && <button className="secondary-button" onClick={() => void act(() => state?.reviewed
          ? command(connection, 'externalrevoke', {}) : command(connection, 'externalrelease', { contextId: preview.contextId }))}>
          {state?.reviewed ? 'Revoke shared context' : 'Share reviewed context'}</button>}
      </fieldset>
      {preview && <div className="review-box"><h3>{state?.reviewed ? 'Reviewed context shared' : 'Context awaiting review'}</h3>
        <p>Review the exact payload before sharing with the connected agent.</p><pre>{JSON.stringify(preview, null, 2)}</pre></div>}
      {state?.validation && <p role="status">{state.validation.valid ? 'Candidate validated' : 'Candidate rejected by plan validation'}</p>}
      {state?.reviewed && <p>Ask Codex to read the shared context, submit a journey, and request human review.</p>}
      {Boolean(state?.candidates.length) && <label>Agent candidate<select value={candidate?.id ?? ''}
        onChange={(event) => setSelected(event.target.value)}>
        {!candidate && <option value="">Select a candidate</option>}
        {state?.candidates.map(({ id, state }) => <option key={id} value={id}>{id.slice(0, 8)} / {state.replaceAll('_', ' ')}</option>)}
      </select></label>}
      {binding && candidate && <div className="review-box"><h3>Candidate {candidate.id.slice(0, 8)}</h3>
        <p role="status">Candidate status <strong>{candidate.state.replaceAll('_', ' ')}</strong></p>
        {candidate.humanModified && <p>Includes human changes to the agent draft.</p>}
        {candidate.execution && <div className="external-result">
          <p>Run <code>{candidate.execution.runId}</code>. Evidence verdict <strong>{candidate.execution.verdict ?? (stage === 5 ? 'Pending' : 'Unavailable')}</strong></p>
          {!!candidate.assessments.length && <ul>{candidate.assessments.map(({ ref, role, status, reason }) =>
            <li key={ref}>{role === 'ui' ? 'Refreshed UI' : 'Independent saved state'} ({ref}) {status}
              {status !== 'MATCH' && ` / ${reason.replaceAll('_', ' ').toLowerCase()}`}</li>)}</ul>}
        </div>}
        {candidate.exploration && candidate.execution?.verdict && <p>
          <button className="secondary-button" onClick={() => void act(() => command(connection, 'sharehistory', {
            candidateId: candidate.id, shared: !candidate.historyShared,
          }))}>{candidate.historyShared ? 'Revoke historical evidence sharing' : 'Share historical evidence with agent'}</button>
        </p>}
        <details><summary>Original agent draft</summary><ol>
        {candidate.actions.map(({ step }, index) => <li key={index}><code>{JSON.stringify(step)}</code></li>)}</ol>
        {candidate.hypotheses.length > 0 && <><h3>Proposed findings</h3><ul>{candidate.hypotheses.map((code) =>
          <li key={code}>{hypotheses[code]}</li>)}</ul></>}
        </details>
        {candidate.approvalRequested && <p role="status">Human approval requested. Open the draft and review the evidence contract below.</p>}
        <div className="author-inline">
          {(candidate.canClear || candidate.cleared) && <button className="secondary-button" disabled={candidate.cleared} onClick={() => void act(() => command(connection, 'externalclear', binding))}>
            {candidate.journeyId ? 'Candidate saved' : candidate.cleared ? 'Cleared for agent to save' : 'Review candidate for saving'}</button>}
          <button className="primary-button dark" onClick={() => void act(async () => {
            const result = await command<CandidateDraft>(connection, 'externalload', binding);
            setSelected(candidate.id);
            load(result, candidate.id);
          })}>Open candidate in editor</button>
        </div>
      </div>}
    </fieldset>
  </section>;
}
