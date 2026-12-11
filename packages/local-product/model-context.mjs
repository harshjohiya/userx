export const safeText = (text, max) => typeof text === 'string' && text.trim().length > 0 && text.length <= max &&
  !/[\x00-\x1f\x7f]|https?:|www\.|[@]|(?:\bsk-|bearer\s|api.?key\s*[=:])|\b[0-9a-f]{8}-[0-9a-f-]{27}\b|\b[a-zA-Z0-9_-]{24,}\b/iu.test(text);

export function reviewedInput(context, mode, semantic) {
  if (mode === 'structural' && semantic === null) return context.input;
  const invalid = () => { throw new Error('INVALID_SEMANTIC_CONTEXT'); };
  if (mode !== 'semantic' || !semantic || Object.getPrototypeOf(semantic) !== Object.prototype ||
      Object.keys(semantic).length !== 2 || !safeText(semantic.objective, 280) ||
      !Array.isArray(semantic.labels) || !semantic.labels.length || semantic.labels.length > 24) invalid();
  const labels = semantic.labels.map((entry) => {
    if (!entry || Object.getPrototypeOf(entry) !== Object.prototype || Object.keys(entry).length !== 2 ||
        typeof entry.ref !== 'string' || !context.refs.has(entry.ref) || !safeText(entry.label, 90)) invalid();
    return { ref: entry.ref, label: entry.label.trim() };
  });
  if (new Set(labels.map(({ ref }) => ref)).size !== labels.length) invalid();
  return { ...context.input, syntheticContext: { objective: semantic.objective.trim(), labels } };
}
