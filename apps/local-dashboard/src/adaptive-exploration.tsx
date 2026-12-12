import { useEffect, useState } from 'react';
import { command, type Connection } from './author';
import type { CandidateDraft } from './external-agent';

type Choice = { label: string; kind: 'read' | 'mutation' };
type Observation = { revision: string; page: string; goalReached: boolean; controls: {
  label: string; role: string; matches: number; enabled: boolean }[]; actions: Choice[] };
type AdaptiveState = { enabled: boolean; released: boolean; review: null | {
  reviewId: string; objective: string; catalog: { name: string; role: string; interaction?: string }[]; budget: number; persona: string; expires: number;
  pages: string[]; reads: { path: string; type: string; query?: string }[];
  profile: { knowledge: string; approach: string };
}; session: null | {
  sessionId: string; status: string; persona: string; objective: string; current: Observation | null;
  timeline: { revision: string; action: Choice | null; outcome: string }[];
  observations: Observation[]; findings: { code: string; kind: string; revision: string; runId: string | null }[];
  attempts: number; budget: number; proposed: Choice | null; candidateId: string | null; candidateContextId: string;
  reproduction: { action: string; path?: string; locator?: { name: string } }[];
} };

const names: Record<string, string> = {
  first_time: 'First-time user', non_technical: 'Non-technical user', experienced: 'Experienced user',
  READ_BOUNDARY_BLOCKED: 'Read boundary blocked a request',
  NAVIGATION_DEAD_END: 'No permitted action advanced the testing objective',
  MISSING_CONTROL: 'Registered goal control unavailable',
  AMBIGUOUS_CONTROL: 'Ambiguous control',
  UNEXPECTED_DIALOG: 'Unexpected dialog',
  REQUIRED_INPUT_PROBLEM: 'Required input unavailable',
  MISSING_COMPLETION_FEEDBACK: 'Missing completion feedback',
  REPRODUCIBLE_EXECUTION_FAILURE: 'Failure reproduced in an approved run',
  BACKEND_OUTCOME_MISMATCH: 'Saved-state outcome mismatch',
  MISSING_EVIDENCE: 'Missing evidence',
  ACTION_FAILED: 'Interaction failed',
};

export function AdaptiveExploration({ connection, load }: {
  connection: Connection; load: (draft: CandidateDraft, candidateId: string) => void;
}) {
  const [state, setState] = useState<AdaptiveState>();
  const [persona, setPersona] = useState(connection.project.defaultPersona ?? 'first-time');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  useEffect(() => {
    let stopped = false;
    let timer: number;
    const read = async () => {
      try {
        const next = await command<AdaptiveState>(connection, 'adaptivestate', {});
        if (!stopped) setState(next);
      } catch { /* polling resumes after a transient service error */ }
      if (!stopped) timer = window.setTimeout(read, 650);
    };
    void read();
    return () => { stopped = true; window.clearTimeout(timer); };
  }, [connection]);
  const act = async (operation: () => Promise<unknown>) => {
    setPending(true);
    setError('');
    try {
      await operation();
      setState(await command<AdaptiveState>(connection, 'adaptivestate', {}));
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Exploration unavailable'); }
    finally { setPending(false); }
  };
  const session = state?.session;
  const active = session && ['STARTING', 'ACTIVE'].includes(session.status);
  const review = state?.review;
  const observation = session?.current;
  return <section className="panel adaptive-panel" aria-labelledby="adaptive-title">
    <div className="panel-heading"><div><h2 id="adaptive-title">Adaptive exploration</h2>
      <p className="muted">{connection.project.objective}</p></div></div>
    <div className="adaptive-body">
      {error && <p className="author-error" role="alert">{error}</p>}
      <div className="author-inline">
        <label>Persona<select value={persona} onChange={(event) => setPersona(event.target.value)} disabled={Boolean(active)}>
          <option value="first-time">First-time user</option>
          <option value="non-technical">Non-technical user</option>
          <option value="experienced">Experienced user</option>
        </select></label>
        <button className="secondary-button" disabled={!state?.enabled || Boolean(active) || pending}
          onClick={() => void act(() => command(connection, 'adaptivepreview', { persona }))}>Preview exploration context</button>
        {(active || review) && <button className="secondary-button" disabled={pending}
          onClick={() => void act(() => command(connection, 'adaptivecancel', {}))}>{active ? 'Cancel exploration' : 'Revoke exploration context'}</button>}
      </div>
      {!state?.enabled && <p className="muted">Enable the local MCP allowlist for this project to share exploration context.</p>}
      {review && <div className="review-box">
        <h3>{state.released ? 'Exploration context shared' : 'Review exploration context'}</h3>
        <p>{review.profile.knowledge} {review.profile.approach}</p>
        <p>The agent can receive visibility, matches, enabled state, and permitted interactions for these registered labels. The session allows {review.budget} proposals.</p>
        <details open={!state.released}><summary>Shared controls</summary>
          <ul>{review.catalog.map(({ name, role, interaction }, index) => <li key={index}>{name} ({role}) / {
            interaction === 'read' ? 'permitted read-only interaction' : interaction === 'mutation' ? 'proposal only' : 'observation only'}</li>)}</ul>
        </details>
        <details><summary>Local browser read boundaries</summary>
          <p>Pages {review.pages.join(', ')}</p>
          <ul>{review.reads.map(({ path, type, query }, index) => <li key={index}><code>{path}</code> ({type}{query ? ', fixture project only' : ''})</li>)}</ul>
        </details>
        {state.released ? <p>Ask Codex to explore using project <code>{connection.project.id}</code> and review ID <code>{review.reviewId}</code>.</p> :
          <button className="primary-button dark" disabled={pending}
            onClick={() => void act(() => command(connection, 'adaptiverelease', { reviewId: review.reviewId }))}>Share reviewed exploration context</button>}
      </div>}
      {session && <>
        <div className="author-inline" role="status">
          <strong>{session.status.replaceAll('_', ' ')}</strong>
          <span>{names[session.persona.replaceAll('-', '_')]}</span>
          <span>{session.attempts} / {session.budget} proposals</span>
          {observation?.goalReached && <span>Goal control reached</span>}
        </div>
        <div className="adaptive-grid">
          <div className="review-box">
            <h3>Current observation</h3>
            {observation && <><p><code>{observation.page}</code></p><ul>{observation.controls.map(({ role, label, matches, enabled }) =>
              <li key={role + label}>{label} ({role}){matches > 1 ? ` / ${matches} matches` : !enabled ? ' / disabled' : ''}</li>)}</ul>
              {!!observation.actions.length && <><h4>Available at this observation</h4><ul>{observation.actions.map((action, index) =>
                <li key={index}>{action.label}{action.kind === 'mutation' ? ' / requires approval' : ''}</li>)}</ul></>}</>}
            {session.proposed && <p>Proposed action <strong>{session.proposed.label}</strong>. {session.candidateId ? 'Included in the candidate journey.' : 'Awaiting a reviewed candidate and fresh human approval.'}</p>}
          </div>
          <div className="review-box">
            <h3>Agent timeline</h3>
            <ol>{session.timeline.map((event, index) => <li key={index}>
              {event.outcome.replaceAll('_', ' ')} {event.action?.label ?? session.observations.find((entry) => entry.revision === event.revision)?.page}
            </li>)}</ol>
          </div>
        </div>
        {!!session.findings.length && <div className="review-box"><h3>Findings</h3><ul>
          {session.findings.map((finding, index) => {
            const support = session.observations.find((entry) => entry.revision === finding.revision);
            const recovery = finding.code === 'NAVIGATION_DEAD_END' && finding.kind === 'observed' ? support?.actions : undefined;
            return <li key={index}>
              <strong>{names[finding.code] ?? finding.code}</strong> / {finding.kind} / observation <code>{finding.revision.slice(0, 8)}</code>
              {finding.runId && <> / run <code>{finding.runId}</code></>}
              {recovery && <p>{recovery.length ? 'Recovery was available through ' + recovery.map(({ label }) => label).join(', ') + '.' :
                'No permitted recovery action was available.'}</p>}
              {support && <details>
                <summary>Supporting observation</summary>
                <ul>{support.controls.map((control, index) =>
                  <li key={index}>{control.label} ({control.role}) / {control.matches} visible matches</li>)}</ul>
              </details>}
            </li>;
          })}</ul></div>}
        {!!session.reproduction.length && <details className="review-box"><summary>Reproduce the observed path</summary>
          <ol>{session.reproduction.map(({ action, path, locator }, index) => <li key={index}>
            {action === 'navigate' ? 'Navigate to ' + path : 'Activate ' + locator?.name}</li>)}</ol></details>}
        {session.candidateId && <div className="review-box">
          <h3>Candidate journey</h3><p><code>{session.candidateId}</code></p>
          <button className="primary-button dark" disabled={pending} onClick={() => void act(async () => {
            const id = session.candidateId!;
            const draft = await command<CandidateDraft>(connection, 'externalload', { contextId: session.candidateContextId, candidateId: id });
            load(draft, id);
          })}>Review adaptive candidate</button>
        </div>}
      </>}
    </div>
  </section>;
}
