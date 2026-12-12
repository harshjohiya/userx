import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { adaptiveMutations } from './adaptive-tools.mjs';
import { bridgeErrors, tools } from './tools.mjs';

const port = Number(process.env.USERX_PORT ?? 4179);
const token = process.env.USERX_EXTERNAL_TOKEN;
if (!Number.isSafeInteger(port) || port < 1 || port > 65535 || !token || !/^[a-f0-9]{64}$/u.test(token)) {
  process.stderr.write('Set USERX_EXTERNAL_TOKEN and the local UserX port before launching this MCP server.\n');
  process.exit(1);
}

const server = new McpServer({ name: 'userx', version: '0.1.0' });
for (const [name, [description, inputSchema, outputSchema]] of Object.entries(tools)) {
  const changesDraft = ['submit_candidate', 'save_reviewed_plan', 'prepare_approval_request', 'submit_configuration_proposal'].includes(name) ||
    adaptiveMutations.has(name);
  server.registerTool(name, { description, inputSchema, outputSchema,
    annotations: { readOnlyHint: !changesDraft, destructiveHint: false, openWorldHint: false } }, async (args, { signal }) => {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/external-agent`, {
        method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json', 'x-userx-external-token': token },
        signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]), body: JSON.stringify({ tool: name, arguments: args }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result?.error);
      const structuredContent = outputSchema.parse(result);
      return { structuredContent, content: [{ type: 'text', text: JSON.stringify(structuredContent) }] };
    } catch (error) {
      const message = error instanceof Error && bridgeErrors.includes(error.message) ? error.message : 'EXTERNAL_UNAVAILABLE';
      return { isError: true, content: [{ type: 'text', text: signal.aborted ? 'CANCELLED' : message }] };
    }
  });
}
await server.connect(new StdioServerTransport());
