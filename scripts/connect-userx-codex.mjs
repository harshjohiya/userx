import { spawn } from 'node:child_process';
import { once } from 'node:events';

export const agentEnvironment = (environment) =>
  Object.fromEntries(Object.entries(environment).filter(([name]) => !/^USERX_DISCOVERY_/iu.test(name)));

if (import.meta.main) {
  const userxPort = process.env.USERX_PORT;
  const [codex, entry] = process.argv.slice(2);
  const config = `mcp_servers.userx={command=${JSON.stringify(process.execPath)},args=[${JSON.stringify(entry)}],env_vars=["USERX_EXTERNAL_TOKEN","USERX_PORT"],required=true,tools={submit_candidate={approval_mode="approve"},prepare_approval_request={approval_mode="approve"},start_exploration={approval_mode="approve"},propose_exploration_action={approval_mode="approve"},create_exploration_candidate={approval_mode="approve"},record_exploration_finding={approval_mode="approve"},end_exploration={approval_mode="approve"}}}`;

  if (!/^\d{1,5}$/u.test(userxPort ?? '') || !/^[a-f0-9]{64}$/u.test(process.env.USERX_EXTERNAL_TOKEN ?? '')) {
    throw new Error('Start UserX with Start-UserX.ps1 before connecting Codex.');
  }

  const child = spawn(codex, ['-c', config], { stdio: 'inherit', env: agentEnvironment(process.env) });
  const [code] = await once(child, 'close');
  process.exitCode = code ?? 1;
}
