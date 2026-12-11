import { useEffect, useState } from 'react';
import { command, type Connection, type Plan } from './author';
import { parseReport } from './report';

type Action = { ref: string; step: Plan['steps'][number] };
type AgentState = { enabled: boolean; lastSeen: string | null; reviewed: boolean; inputMode: string | null;
  preview: { contextId: string; objective: string; actions: Action[] } | null;
  candidate: { id: string; actions: Action[]; hypotheses: string[]; cleared: boolean; journeyId: string | null } | null;
  validation: { valid: boolean; code: string } | null; approval: { candidateId: string } | null };
const hypotheses: Record<string, string> = {
  COMPLETION_FEEDBACK_REQUIRES_CHECK: 'Check the workflow’s completion feedback.',
  SAVED_STATE_REQUIRES_CHECK: 'Check the result with the independent saved-state observer.',
  REQUIRED_ACTION_UNRESOLVED: 'Review the journey for a missing required action.',
};

export function ExternalAgent({ connection, busy, load }: { connection: Connection; busy: boolean; load: (plan: Plan) => void }) {
  const [state, setState] = useState<AgentState>();
  const [status, setStatus] = useState('IDLE');
  const [verdict, setVerdict] = useState('');
  const [pending, setPending] = useState(false);
  const [mode, setMode] = useState<string>();
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const refresh = () => void Promise.all([command<AgentState>(connection, 'externalstate', {}),
      command<{ progress: string; reports: unknown[] }>(connection, 'state', {})]).then(([agent, execution]) => {
      if (!active) return;
      setState(agent);
      setStatus(execution.progress);
      setVerdict(execution.reports.length ? parseReport(JSON.stringify(execution.reports.at(-1))).decision.verdict : '');
    }).catch(() => { if (active) setState(undefined); });
    refresh();
    const timer = window.setInterval(refresh, 700);
    return () => { active = false; window.clearInterval(timer); };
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
  const candidate = state?.candidate;
  const binding = preview && candidate ? { contextId: preview.contextId, candidateId: candidate.id } : null;
  const recent = state?.lastSeen && Date.now() - Date.parse(state.lastSeen) < 120_000;
  return <section className="panel external-agent" aria-labelledby="external-title">
    <div className="panel-heading"><div><h2 id="external-title">External AI Agent</h2><p role="status" className="muted">
      {state === undefined ? 'Checking local service' : !state.enabled ? 'Agent access disabled for this project' :
        recent ? 'Agent active recently' : state.lastSeen ? 'Agent inactive' : 'Waiting for an MCP client'}</p></div></div>
    <fieldset className="external-controls" disabled={!state?.enabled || busy || pending}>
      <p>Execution {status.replaceAll('_', ' ').toLowerCase()} · Latest verdict {verdict || 'UNTESTED'}</p>
      {error && <p className="author-error" role="alert">{error}</p>}
      <div className="author-inline">
        <label>Context detail<select value={inputMode} onChange={(event) => setMode(event.target.value)}>
          <option value="structural">Structural aliases</option><option value="semantic">Reviewed synthetic labels</option>
        </select></label>
        <button className="secondary-button" onClick={() => void act(async () => {
          await command(connection, 'discover', { id: project.id, url: project.url, objective: project.objective });
          await command(connection, 'externalpreview', { mode: inputMode });
        })}>Discover and preview context</button>
        {preview && <button className="secondary-button" onClick={() => void act(() => state?.reviewed
          ? command(connection, 'externalrevoke', {}) : command(connection, 'externalrelease', { contextId: preview.contextId }))}>
          {state?.reviewed ? 'Revoke shared context' : 'Share reviewed context'}</button>}
      </div>
      {preview && <div className="review-box"><h3>{state?.reviewed ? 'Reviewed context shared' : 'Context awaiting review'}</h3>
        <p>Review the exact payload before sharing with the connected agent.</p><pre>{JSON.stringify(preview, null, 2)}</pre></div>}
      {state?.validation && <p role="status">{state.validation.valid ? 'Candidate validated' : 'Candidate rejected by plan validation'}</p>}
      {binding && candidate && <div className="review-box"><h3>Agent-submitted journey</h3><ol>
        {candidate.actions.map(({ step }, index) => <li key={index}><code>{JSON.stringify(step)}</code></li>)}</ol>
        {candidate.hypotheses.length > 0 && <><h3>Proposed findings</h3><ul>{candidate.hypotheses.map((code) =>
          <li key={code}>{hypotheses[code]}</li>)}</ul></>}
        {state?.approval && <p role="status">Human approval requested. Open the draft and review the evidence contract below.</p>}
        <div className="author-inline">
          <button className="secondary-button" disabled={candidate.cleared} onClick={() => void act(() => command(connection, 'externalclear', binding))}>
            {candidate.journeyId ? 'Candidate saved' : candidate.cleared ? 'Cleared for agent to save' : 'Review candidate for saving'}</button>
          <button className="primary-button dark" onClick={() => void act(async () => {
            const result = await command<{ plan: Plan }>(connection, 'externalload', binding);
            load(result.plan);
          })}>Open candidate in editor</button>
        </div>
      </div>}
    </fieldset>
  </section>;
}
