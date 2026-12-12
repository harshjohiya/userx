import { mapPage } from '../assisted-journey/application-map.mjs';
import { catalogFor } from './generic-registration.mjs';
import { randomUUID } from 'node:crypto';
import { key, pagePath, readClick, readControl, syntheticTextField, targetFor } from '../assisted-journey/adaptive-policy.mjs';
import { adaptiveReadBoundary } from '../assisted-journey/adaptive-transport.mjs';
import { navigate, withPage } from '../assisted-journey/browser.mjs';
import { persona } from '../assisted-journey/agent.mjs';
import { safeText } from './model-context.mjs';

const fail = (code) => { throw new Error(code); };
const approvalWindow = 180_000;
const defaults = { actions: 10, idleMs: 45_000, timeoutMs: 120_000 };
const fixed = (value) => structuredClone(value);

export function adaptiveAgent({ scope, fixture, allowed, ensureIdle, acquire, persist, history = [], createCandidate, reports, readHistory, limits = defaults }) {
  const localCatalog = { pages: [], controls: [], fields: [], suggestedPages: [], resources: [] };
  let lease, preview, live, latest = history.at(-1);
  const releasedRuns = new Map();
  if (latest && ['ACTIVE', 'STARTING'].includes(latest.status)) latest = { ...latest, status: 'INTERRUPTED' };

  function publicState(run) {
    const { sessionId, status, current, objective, persona, profile, attempts, budget, invalidActions, repeatedActions, proposed,
      candidateId, elapsedMs } = run;
    return { sessionId, status, current, objective, persona, profile, attempts, budget, invalidActions, repeatedActions, proposed,
      candidateId, elapsedMs: run.started ? Math.round((run.ended ?? performance.now()) - run.started) : elapsedMs };
  }
  function outcomeFindings(run, runId) {
    if (!run.candidateId) return [];
    return reports().filter(({ origin, report }) => origin?.candidateId === run.candidateId &&
      (!runId || report.metadata.runId === runId)).slice(-3).flatMap(({ report, execution }) => {
      const { runId } = report.metadata;
      const revision = run.current.revision;
      const add = (code) => ({ code, runId, revision, kind: 'reproduced' });
      const codes = new Set();
      if (report.decision.assessments.some(({ role, check }) => role === 'saved' && check === 'MISMATCH')) codes.add('BACKEND_OUTCOME_MISMATCH');
      if (report.decision.assessments.some(({ check }) => check === 'UNKNOWN') || report.decision.journey === 'UNTESTED') codes.add('MISSING_EVIDENCE');
      if (['FAILED', 'TIMED_OUT'].includes(report.journey)) codes.add('REPRODUCIBLE_EXECUTION_FAILURE');
      if (execution?.action === 'wait-visible' && execution.reason === 'ACTION_TIMEOUT') codes.add('MISSING_COMPLETION_FEEDBACK');
      return [...codes].map(add);
    });
  }
  const timeline = (run, runId) => fixed({ ...publicState(run), timeline: run.timeline, observations: run.observations,
    findings: [...run.findings, ...outcomeFindings(run, runId)].slice(-48) });
  const record = (run) => ({ ...publicState(run), reviewId: run.reviewId, timeline: run.timeline,
    observations: run.observations, findings: run.findings, reproduction: run.steps });
  const archive = (entry, snapshot) => {
    const updated = [...(entry.explorations ?? []).filter(({ sessionId }) => sessionId !== snapshot.sessionId), snapshot];
    const recent = new Set(updated.filter(({ candidateId }) => !candidateId).slice(-8).map(({ sessionId }) => sessionId));
    entry.explorations = updated.filter(({ sessionId, candidateId }) => candidateId || recent.has(sessionId));
  };
  const save = (run) => persist((entry) => archive(entry, record(run)));
  const note = (run, code, revision, kind = 'observed') => {
    const finding = { code, revision, kind, runId: null };
    if (!run.findings.some((existing) => existing.code === code && existing.revision === revision && existing.kind === kind)) {
      run.findings.push(finding);
      run.findings = run.findings.slice(-32);
    }
    return finding;
  };
  const event = (run, revision, action, outcome) => {
    run.timeline.push({ revision, action, outcome });
    run.timeline = run.timeline.slice(-32);
  };
  function stop(run, status) {
    if (!['ACTIVE', 'STARTING'].includes(run.status)) return;
    run.status = status;
    run.ended = performance.now();
    clearTimeout(run.timer);
    clearTimeout(run.idleTimer);
    run.controller.abort();
  }
  function touch(run) {
    clearTimeout(run.idleTimer);
    run.idleTimer = setTimeout(() => stop(run, 'EXPIRED'), limits.idleMs);
    run.idleTimer.unref();
  }
  async function observe(run) {
    const path = pagePath(run.page, scope);
    const waiting = scope.inputs?.find(({ id }) => id === run.seed.readyFields?.[path]);
    if (waiting) await run.page.locator(waiting.selector).waitFor({ state: 'visible', timeout: 2500 }).catch(() => {});
    const declarations = scope.adaptive.controls.filter(({ page }) => page === path);
    const registered = await Promise.all(declarations.map(async (entry) => {
      const locator = run.page.getByRole(entry.role, { name: entry.name, exact: true });
      const matches = Math.min(99, await locator.count());
      const visible = matches > 1 || matches === 1 && await locator.isVisible();
      if (!visible && matches < 2) return { matches: 0, enabled: false, entry };
      const enabled = matches === 1 && await locator.isEnabled();
      const read = readControl(scope, path, entry);
      const target = enabled && read ? await targetFor(run.page, read, scope) : null;
      if (target) await target.dispose();
      const kind = target ? 'read' : matches === 1 && visible && entry.interaction === 'mutation' &&
        (enabled || scope.adaptive.exact && entry.inputs?.length) ? 'mutation' : null;
      return { matches, enabled, entry, kind };
    }));
    const required = new Set(registered.filter(({ kind }) => kind === 'mutation').flatMap(({ entry }) => entry.inputs ?? []));
    const availableInputs = [];
    for (const field of (scope.inputs ?? []).filter(({ id }) => required.has(id))) {
      const target = run.page.locator(field.selector);
      if (scope.adaptive.exact ? await syntheticTextField(target) :
        await target.count() === 1 && await target.isVisible() && await target.isEnabled()) availableInputs.push(field.id);
    }
    const snapshot = registered.filter(({ matches }) => matches > 0)
      .map(({ entry, matches, enabled }) => ({ label: entry.name, role: entry.role, matches, enabled }));
    const accessible = registered.filter(({ kind, entry }) => kind &&
      (kind !== 'mutation' || (entry.inputs ?? []).every((id) => availableInputs.includes(id))));
    if (scope.adaptive.exact) {
      const mapped = await mapPage(run.page, scope.pages);
      const proposal = catalogFor({ pages: [{ path, ...mapped }], resources: [] });
      localCatalog.pages = [...new Set([...localCatalog.pages, ...proposal.pages])];
      localCatalog.suggestedPages = [...new Set([...localCatalog.suggestedPages, ...proposal.suggestedPages])].slice(0, 24);
      localCatalog.controls = [...new Map([...localCatalog.controls, ...proposal.controls].map((entry) => [key(entry), entry])).values()].slice(-48);
      localCatalog.fields = [...new Map([...localCatalog.fields, ...proposal.fields].map((entry) => [entry.page + ':' + entry.selector, entry])).values()].slice(-24);
    }
    const fingerprint = JSON.stringify([path, snapshot, accessible.map(({ kind }) => kind), availableInputs, run.nativeDialogs]);
    if (fingerprint === run.fingerprint) return;
    const revision = randomUUID();
    run.proposed = null;
    run.fingerprint = fingerprint;
    run.actions = new Map(accessible.map(({ entry, kind }) => {
      const action = { ref: randomUUID(), label: entry.name, kind };
      return [action.ref, { action, entry }];
    }));
    const goalReached = registered.some(({ entry, matches, enabled }) => key(entry) === key(scope.adaptive.goal) && matches === 1 && (enabled ||
      accessible.some((control) => key(control.entry) === key(entry))));
    run.current = { revision, page: 'page-' + (scope.pages.indexOf(path) + 1), goalReached, controls: snapshot,
      actions: [...run.actions.values()].map(({ action }) => action) };
    run.availableInputs = availableInputs;
    run.observations = [...run.observations, run.current].slice(-24);
    const retained = new Set(run.observations.map(({ revision }) => revision));
    run.findings = run.findings.filter(({ revision }) => retained.has(revision));
    run.timeline = run.timeline.filter(({ revision }) => retained.has(revision));
    event(run, revision, null, 'OBSERVED');
    if (snapshot.some(({ matches }) => matches > 1)) note(run, 'AMBIGUOUS_CONTROL', revision);
    if (!goalReached && accessible.every(({ entry }) => entry.recovery)) note(run, 'NAVIGATION_DEAD_END', revision);
    if (run.nativeDialogs > 0 || registered.some(({ entry, matches }) => entry.unexpected && matches)) note(run, 'UNEXPECTED_DIALOG', revision);
    if (availableInputs.length < required.size) {
      note(run, 'REQUIRED_INPUT_PROBLEM', revision);
    }
    if (path === scope.adaptive.goal.page && !goalReached) note(run, 'MISSING_CONTROL', revision);
  }
  function lookup(sessionId) {
    const run = releasedRuns.get(sessionId);
    if (!run || Date.now() > run.availableUntil) fail('EXPLORATION_NOT_FOUND');
    return run;
  }
  async function within(run, operation) {
    if (run.pending || run.converting) fail('BUSY');
    clearTimeout(run.idleTimer);
    const pending = Promise.resolve().then(operation);
    run.pending = pending;
    try { return await pending; }
    finally { run.pending = null; if (run.status === 'ACTIVE') touch(run); }
  }
  function checkRevision(run, revision) {
    if (run.current?.revision !== revision) fail('STALE_OBSERVATION');
  }
  async function start(reviewId, signal) {
    ensureIdle();
    if (live && !live.closed) fail('BUSY');
    if (!lease || lease.reviewId !== reviewId || Date.now() > lease.expires) fail('CONTEXT_REVIEW_REQUIRED');
    const releaseBrowser = acquire?.();
    const run = { ...lease, sessionId: randomUUID(), status: 'STARTING', started: performance.now(), attempts: 0, budget: limits.actions,
      invalidActions: 0, repeatedActions: 0, current: null, timeline: [], observations: [], findings: [], actions: new Map(),
      proposed: null, candidateId: null, nativeDialogs: 0, controller: new AbortController(), visited: new Set(),
      availableUntil: Date.now() + approvalWindow, steps: [{ action: 'navigate', path: new URL(scope.url).pathname }] };
    const started = Promise.withResolvers();
    lease = preview = null;
    live = latest = run;
    releasedRuns.set(run.sessionId, run);
    if (releasedRuns.size > 8) releasedRuns.delete(releasedRuns.keys().next().value);
    run.timer = setTimeout(() => {
      if (run.status === 'STARTING') started.reject(new Error('EXPLORATION_ENDED'));
      stop(run, 'BUDGET_EXHAUSTED');
    }, limits.timeoutMs);
    run.timer.unref();
    const cancelled = () => { started.reject(new Error('CANCELLED')); stop(run, 'CANCELLED'); };
    signal.addEventListener('abort', cancelled, { once: true });
    run.done = (async () => {
      try {
        const boundarySignal = run.controller.signal;
        run.seed = await fixture.setup('discovery', boundarySignal);
        run.boundary = adaptiveReadBoundary(scope, run.seed, boundarySignal, run.started + limits.timeoutMs);
        await withPage(scope, run.seed, true, boundarySignal, async (page) => {
          run.page = page;
          page.on('dialog', (dialog) => { run.nativeDialogs++; void dialog.dismiss().catch(() => {}); });
          await navigate(page, scope, run.steps[0].path);
          if (scope.adaptive.exact) await page.waitForLoadState('networkidle', { timeout: 1600 }).catch(() => {});
          await observe(run);
          if (boundarySignal.aborted) fail('CANCELLED');
          run.status = 'ACTIVE';
          touch(run);
          if (run.boundary.invalid) stop(run, 'BLOCKED');
          await save(run);
          signal.removeEventListener('abort', cancelled);
          started.resolve(publicState(run));
          if (!boundarySignal.aborted) await new Promise((resolve) => boundarySignal.addEventListener('abort', resolve, { once: true }));
        }, run.boundary);
      } catch (error) {
        stop(run, 'BLOCKED');
        started.reject(new Error(run.status === 'CANCELLED' ? 'CANCELLED' : 'READ_BOUNDARY_BLOCKED'));
      } finally {
        signal.removeEventListener('abort', cancelled);
        await run.pending?.catch(() => {});
        try { await save(run); } finally { run.closed = true; releaseBrowser?.(); }
      }
    })().catch(() => { run.closed = true; });
    return started.promise;
  }
  async function refresh(run) {
    try { await observe(run); }
    catch {
      if (run.current && run.status === 'ACTIVE') note(run, 'READ_BOUNDARY_BLOCKED', run.current.revision);
      stop(run, 'BLOCKED');
      return false;
    }
    if (!run.boundary.invalid && !run.boundary.exhausted) return run.status === 'ACTIVE';
    note(run, 'READ_BOUNDARY_BLOCKED', run.current.revision);
    stop(run, run.boundary.exhausted ? 'BUDGET_EXHAUSTED' : 'BLOCKED');
    return false;
  }
  async function propose(run, { revision, actionRef }, signal) {
    if (run.status !== 'ACTIVE') fail('EXPLORATION_ENDED');
    return within(run, async () => {
      const cancelled = () => stop(run, 'CANCELLED');
      signal.addEventListener('abort', cancelled, { once: true });
      try {
        if (run.attempts >= run.budget) {
          stop(run, 'BUDGET_EXHAUSTED');
          return publicState(run);
        }
        run.attempts++;
        if (!await refresh(run)) return publicState(run);
        const choice = run.actions.get(actionRef);
        if (revision !== run.current.revision || !choice) {
          run.invalidActions++;
          if (run.attempts >= run.budget) stop(run, 'BUDGET_EXHAUSTED');
          await save(run);
          checkRevision(run, revision);
          fail('ACTION_NOT_PERMITTED');
        }
        if (choice.action.kind === 'mutation') {
          run.proposed = choice.action;
          event(run, revision, choice.action, 'PROPOSED');
          await save(run);
          return publicState(run);
        }
        const previous = run.current.revision;
        const signature = JSON.stringify([run.fingerprint, key(choice.entry)]);
        if (run.visited.has(signature)) run.repeatedActions++;
        run.visited.add(signature);
        try {
          const { role, name } = choice.entry;
          const locator = { role, name };
          await readClick(run.page, scope, locator);
          if (run.controller.signal.aborted) fail('CANCELLED');
          if (run.boundary.invalid || run.boundary.exhausted) fail('READ_BOUNDARY_BLOCKED');
          run.fingerprint = null; // Reissue opaque references after every interaction, including a no-op.
          await observe(run);
          if (run.boundary.invalid || run.boundary.exhausted) fail('READ_BOUNDARY_BLOCKED');
          run.steps.push({ action: 'read-click', locator });
          event(run, run.current.revision, choice.action, 'EXECUTED');
        } catch (error) {
          if (run.status === 'ACTIVE') {
            const blocked = run.boundary.invalid || error.message === 'READ_BOUNDARY_BLOCKED';
            note(run, blocked ? 'READ_BOUNDARY_BLOCKED' : 'ACTION_FAILED', previous);
            event(run, previous, choice.action, blocked ? 'BLOCKED' : 'FAILED');
            stop(run, run.boundary.exhausted ? 'BUDGET_EXHAUSTED' : 'BLOCKED');
          }
        }
        if (run.attempts >= run.budget && !run.current.goalReached) stop(run, 'BUDGET_EXHAUSTED');
        await save(run);
        return publicState(run);
      } finally { signal.removeEventListener('abort', cancelled); }
    });
  }
  async function tool(name, args, signal) {
    if (!allowed()) fail('EXPLORATION_DISABLED');
    if (name === 'get_exploration_history') {
      const run = readHistory(args);
      const snapshot = timeline(run, args.runId);
      return { sessionId: snapshot.sessionId, candidateId: snapshot.candidateId, objective: snapshot.objective,
        status: snapshot.status, findings: snapshot.findings,
        timeline: snapshot.timeline.map(({ action, ...event }) => ({ ...event,
          action: action ? { label: action.label, kind: action.kind } : null })),
        observations: snapshot.observations.map(({ actions: _actions, ...facts }) => facts) };
    }
    if (!scope.adaptive) fail('EXPLORATION_DISABLED');
    if (signal.aborted) fail('CANCELLED');
    if (name === 'start_exploration') return start(args.reviewId, signal);
    const run = lookup(args.sessionId);
    if (name === 'get_exploration_timeline') return timeline(run);
    if (name === 'end_exploration') {
      stop(run, args.cancel ? 'CANCELLED' : run.current?.goalReached ? 'GOAL_REACHED' : 'ENDED');
      await run.done;
      return publicState(run);
    }
    if (name === 'observe_exploration' || name === 'list_exploration_actions') {
      if (run.status === 'ACTIVE') await within(run, async () => {
        const before = run.current.revision;
        await refresh(run);
        if (before !== run.current.revision) await save(run);
      });
      if (name === 'observe_exploration') return publicState(run);
      if (!run.current) fail('EXPLORATION_ENDED');
      return { revision: run.current.revision, actions: run.status === 'ACTIVE' ? run.current.actions : [] };
    }
    if (name === 'propose_exploration_action') return propose(run, args, signal);
    if (name === 'record_exploration_finding') return within(run, async () => {
      if (!run.observations.some(({ revision }) => revision === args.revision)) fail('STALE_OBSERVATION');
      const finding = note(run, args.code, args.revision, 'hypothesis');
      await save(run);
      return { finding };
    });
    if (name === 'create_exploration_candidate') {
      checkRevision(run, args.revision);
      if (run.candidateId) return { candidateId: run.candidateId };
      if (!['ACTIVE', 'ENDED', 'GOAL_REACHED'].includes(run.status) || run.pending || run.converting) fail('BUSY');
      if (args.mutationRef && run.proposed?.ref !== args.mutationRef) fail('ACTION_NOT_PERMITTED');
      run.converting = true;
      try {
        clearTimeout(run.idleTimer);
        if (run.status === 'ACTIVE' && !await refresh(run)) fail('EXPLORATION_ENDED');
        checkRevision(run, args.revision);
        const steps = [...run.steps];
        if (args.mutationRef) {
          const target = run.actions.get(args.mutationRef).entry;
          for (const inputId of target.inputs ?? []) {
            if (!run.availableInputs.includes(inputId)) fail('INVALID_CANDIDATE');
            const field = scope.inputs.find(({ id }) => id === inputId);
            steps.push({ action: 'fill', inputId, fixture: field.entries[0].id });
          }
          steps.push({ action: 'click', locator: { role: target.role, name: target.name } });
        }
        if (steps.length < 2) fail('INVALID_CANDIDATE');
        stop(run, run.current.goalReached ? 'GOAL_REACHED' : 'ENDED');
        await run.done;
        run.candidateId = await createCandidate(run.reviewId, steps, { sessionId: run.sessionId, revision: args.revision },
          (entry, candidateId) => archive(entry, { ...record(run), candidateId }));
        return { candidateId: run.candidateId };
      } finally { run.converting = false; if (run.status === 'ACTIVE') touch(run); }
    }
    fail('INVALID_COMMAND');
  }
  return {
    localArchive: timeline,
    localSession: () => latest ? timeline(latest) : null,
    discoveryProposals: () => fixed({ ...localCatalog, resources: live?.boundary?.proposals ?? [] }),
    running: () => Boolean(live && !live.closed),
    settle: () => live?.done,
    cancel: () => { if (live) stop(live, 'CANCELLED'); },
    tool,
    async dashboard(action, payload) {
      if (action === 'adaptivestate') return { enabled: Boolean(allowed() && scope.adaptive), review: preview ?? lease ?? null,
        released: Boolean(lease), session: latest ? { ...timeline(latest), candidateContextId: latest.reviewId, reproduction: latest.steps ?? latest.reproduction } : null };
      if (!allowed() || !scope.adaptive) fail('EXPLORATION_DISABLED');
      if (action === 'adaptivecancel') {
        preview = lease = null;
        releasedRuns.clear();
        if (live) { stop(live, 'CANCELLED'); await live.done; }
        return { cancelled: true };
      }
      ensureIdle();
      if (live && !live.closed) fail('BUSY');
      if (action === 'adaptivepreview') {
        const profile = persona({ kind: payload.persona });
        const catalog = scope.adaptive.controls.map(({ role, name, interaction }) => ({ role, name, interaction }));
        const labels = catalog.map(({ name }) => name);
        if (!safeText(scope.objective, 280) || labels.some((label) => !safeText(label, 90))) fail('INVALID_SEMANTIC_CONTEXT');
        lease = null;
        preview = { reviewId: randomUUID(), persona: profile.kind, objective: scope.objective, catalog, budget: limits.actions,
          profile, pages: scope.adaptive.pages, reads: scope.adaptive.reads, expires: Date.now() + approvalWindow };
        return { review: preview };
      }
      if (action === 'adaptiverelease') {
        if (preview?.reviewId !== payload.reviewId || Date.now() > preview.expires) fail('CONTEXT_REVIEW_REQUIRED');
        lease = preview;
        return { released: true };
      }
      fail('INVALID_COMMAND');
    },
  };
}
