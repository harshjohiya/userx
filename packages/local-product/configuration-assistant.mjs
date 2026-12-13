import { randomUUID } from 'node:crypto';
import { configurationContext } from '../mcp-server/configuration-tools.mjs';
import { simplePath } from '../assisted-journey/application-map.mjs';
import { safeText } from './model-context.mjs';

const readTypes = ['script', 'stylesheet', 'fetch', 'xhr', 'image', 'font'];
const completionRoles = ['heading', 'button', 'link', 'textbox'];
const kindsFor = {
  url: ['url'], email: ['email'], number: ['number'], tel: ['telephone'],
  text: ['text', 'slug', 'url'], search: ['text', 'slug'], textarea: ['text'],
};
const validPath = (value) => typeof value === 'string' && value.length <= 100 && simplePath.test(value);
const validSelector = (value) => value.startsWith('#') && safeText(value.slice(1), 80);
const index = (entries, prefix) => entries.map((value, i) => ({ ref: prefix + '-' + (i + 1), value }));
const refFor = (entries, ref) => entries.find((entry) => entry.ref === ref)?.value;
const fail = () => { throw new Error('INVALID_CONFIGURATION_PROPOSAL'); };

export function previewConfiguration(catalog, settings) {
  const forms = index(catalog.forms.filter(({ page }) => validPath(page)).slice(0, 24), 'form');
  const formFor = ({ page, form }) => forms.find(({ value }) => value.page === page && value.index === form)?.ref ?? null;
  const inputs = index(catalog.fields.filter(({ page, selector, name, type, disabled }) =>
    !disabled && validPath(page) && validSelector(selector) && safeText(name, 90) && kindsFor[type]), 'input');
  const controls = index(catalog.controls.filter(({ page, role, name }) => validPath(page) && safeText(role, 90) && safeText(name, 90)), 'control')
    .map(({ ref, value }) => {
      const { page, name, role, submit, disabled } = value;
      const interactions = ['observe'];
      if (!disabled && !submit && ['button', 'tab', 'menuitem', 'link'].includes(role)) interactions.push('read');
      const hasInputs = inputs.some(({ value: field }) => field.page === page && field.form === value.form);
      if (role === 'button' && (!disabled || hasInputs)) interactions.push('mutation');
      return { ref, value, summary: { ref, page, role, label: name, form: formFor(value), submit, disabled, interactions } };
    });
  const reads = index(catalog.resources.filter(({ path, type }) => validPath(path) && safeText(path, 100) && readTypes.includes(type)), 'read');
  const signals = index(catalog.signals.filter(({ page, selector, text }) => validPath(page) && validSelector(selector) && safeText(text, 90)), 'signal');
  const input = configurationContext.parse({
    contextId: randomUUID(),
    objective: safeText(settings.objective, 280) ? settings.objective : 'Propose a configuration for the isolated application.',
    controls: controls.map(({ summary }) => summary),
    inputs: inputs.map(({ ref, value }) => ({ ref, page: value.page, label: value.name, form: formFor(value),
      required: value.required, kinds: kindsFor[value.type] })),
    reads: reads.map(({ ref, value }) => ({ ref, ...value, approvedForDiscovery: settings.boundaries.reads.includes(value.path) })),
    forms: forms.map(({ ref, value }) => ({ ref, page: value.page, fields: value.controls,
      method: value.method === 'POST' ? 'POST' : 'GET', path: validPath(value.path) && safeText(value.path, 100) ? value.path : null })),
    signals: signals.map(({ ref, value }) => ({ ref, page: value.page, text: value.text })),
  });
  return { input, controls, inputs, reads, signals, proposal: null, expires: null };
}

export function resolveConfigurationProposal(context, proposal) {
  const goal = refFor(context.controls, proposal.goal.ref);
  const declared = context.input.controls.find(({ ref }) => ref === proposal.goal.ref);
  if (!declared?.interactions.includes(proposal.goal.interaction)) fail();
  const isWrite = proposal.goal.interaction === 'mutation';
  const form = context.input.forms.find(({ ref }) => ref === proposal.writeForm);
  if (proposal.writeForm !== null && (!isWrite || !form?.path || form.ref !== declared.form || form.method !== 'POST')) fail();
  if ((!isWrite && proposal.inputs.length) || (isWrite && declared.disabled && !proposal.inputs.length) ||
      new Set(proposal.inputs.map(({ ref }) => ref)).size !== proposal.inputs.length) fail();
  const marker = randomUUID().slice(0, 8);
  const samples = { text: 'UserX test ' + marker, slug: 'userx-' + marker, url: 'https://example.com/userx-' + marker,
    email: 'userx-' + marker + '@example.com', number: '42', telephone: '2025550142' };
  const inputs = proposal.inputs.map(({ ref, kind }) => {
    const field = context.input.inputs.find((entry) => entry.ref === ref);
    if (!field?.kinds.includes(kind) || field.page !== goal.page || field.form !== declared.form) fail();
    return { ref, selector: refFor(context.inputs, ref).selector, label: field.label, value: samples[kind] };
  });
  const reads = proposal.reads.map((ref) => refFor(context.reads, ref));
  if (reads.some((read) => !read) || new Set(proposal.reads).size !== reads.length) fail();
  const observer = refFor(context.reads, proposal.possibleObserver);
  if (proposal.possibleObserver !== null && !['fetch', 'xhr'].includes(observer?.type)) fail();
  const completion = refFor(context.controls, proposal.completion);
  if (proposal.completion !== null && (!completion || completion === goal || completion.page !== goal.page ||
      !completionRoles.includes(completion.role))) fail();
  const observation = proposal.ui?.kind === 'observed' ? refFor(context.signals, proposal.ui.ref) : null;
  const expected = proposal.ui?.kind === 'synthetic-text' ? inputs.find(({ ref }) => ref === proposal.ui.ref) : null;
  if (proposal.ui && (proposal.ui.kind === 'observed' ? observation?.page !== goal.page : !expected)) fail();
  return { id: randomUUID(), goal: { ...goal, interaction: proposal.goal.interaction }, reads, writePath: form?.path ?? '',
    inputs: inputs.map(({ selector, label, value }) => ({ selector, label, value })),
    ui: observation ? { selector: observation.selector, text: observation.text } :
      expected ? { selector: '', text: expected.value } : null,
    completion: completion ?? null, possibleObserver: observer?.path ?? null };
}
