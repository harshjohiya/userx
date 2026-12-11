import { planningInstruction as instruction } from '../assisted-journey/planning-contract.mjs';
export { instruction };
export { modelDraft } from '../assisted-journey/planning-contract.mjs';

const object = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const array = (items) => ({ type: 'array', items });
const text = { type: 'string' };
const schema = object({
  steps: array({ anyOf: [
    object({ action: { const: 'navigate' }, path: text }),
    object({ action: { enum: ['attach', 'fill', 'select'] }, inputId: text, fixture: text }),
    object({ action: { enum: ['click', 'wait-visible'] }, locator: object({ role: text, name: text }) }),
  ] }),
  preconditions: array(text), uiOutcomes: array(text), savedEvidence: array(text), unknowns: array(text),
  expected: array(object({ id: text, role: { enum: ['ui', 'saved'] }, count: { type: 'integer' },
    fields: array(object({ key: text, value: { type: ['string', 'number', 'boolean', 'null'] } })) })),
});

const modelId = /^[a-zA-Z0-9.-]{1,90}$/u;
const tokenCount = (count) => Number.isSafeInteger(count) && count >= 0 ? count : null;

export async function anthropicPlan(input, { key, model, signal, request = fetch, timeoutMs = 18_000, onUsage }) {
  if (!key || !modelId.test(model ?? '')) throw new Error('MODEL_UNAVAILABLE');
  if (signal?.aborted) throw new Error('CANCELLED');
  const content = JSON.stringify(input);
  if (Buffer.byteLength(content) > 14_000) throw new Error('MODEL_INPUT_TOO_LARGE');
  const deadline = AbortSignal.timeout(timeoutMs);
  let receiving = false;
  const start = performance.now();
  const metrics = { provider: 'anthropic', requestedModel: model, model: null, httpStatus: null,
    inputTokens: null, outputTokens: null, cacheReadInputTokens: null, cacheCreationInputTokens: null, error: null };
  try {
    const response = await request('https://api.anthropic.com/v1/messages', {
      method: 'POST', redirect: 'error', signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model, max_tokens: 1400, system: instruction,
        messages: [{ role: 'user', content }], output_config: { format: { type: 'json_schema', schema } } }),
    });
    metrics.httpStatus = response.status;
    if (!response.ok) throw new Error('MODEL_REQUEST_FAILED');
    receiving = true;
    const chunks = [];
    let bytes = 0;
    for await (const chunk of response.body) {
      bytes += chunk.length;
      if (bytes > 64 * 1024) throw new Error('MODEL_INVALID_OUTPUT');
      chunks.push(chunk);
    }
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (typeof data.model === 'string' && modelId.test(data.model)) metrics.model = data.model;
    metrics.inputTokens = tokenCount(data.usage?.input_tokens);
    metrics.outputTokens = tokenCount(data.usage?.output_tokens);
    metrics.cacheReadInputTokens = tokenCount(data.usage?.cache_read_input_tokens);
    metrics.cacheCreationInputTokens = tokenCount(data.usage?.cache_creation_input_tokens);
    if (data.stop_reason !== 'end_turn' || data.content?.length !== 1 || data.content[0].type !== 'text' ||
        typeof data.content[0].text !== 'string' || data.content[0].text.length > 18_000) throw new Error('MODEL_INVALID_OUTPUT');
    return JSON.parse(data.content[0].text);
  } catch (error) {
    metrics.error = signal?.aborted ? 'CANCELLED' : deadline.aborted ? 'MODEL_TIMEOUT' :
      error?.message === 'MODEL_REQUEST_FAILED' || !receiving ? 'MODEL_REQUEST_FAILED' : 'MODEL_INVALID_OUTPUT';
    throw new Error(metrics.error);
  } finally {
    onUsage?.({ ...metrics, durationMs: Math.round(performance.now() - start) });
  }
}
