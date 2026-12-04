export const HOSTED_MCP = 'https://gareev.work/mcp';
const hostedEndpoints = new Set([HOSTED_MCP, 'https://www.gareev.work/mcp']);

export type HostedConfig = { mode: 'hosted'; endpoint: string; token: string };
export type Config = HostedConfig | { mode: 'local' };

class GareevConfigError extends Error {
  name = 'GareevConfigError';
}

export function resolveConfig(args: string[], env: NodeJS.ProcessEnv): Config {
  if (args.length > 1 || (args.length === 1 && !['--hosted', '--local'].includes(args[0]))) {
    throw new GareevConfigError('Unknown option. Run gareev-app-mcp --help.');
  }
  const token = env.GAREEV_MCP_API_KEY?.trim();
  if (args[0] === '--local' || (args.length === 0 && !token && !env.GAREEV_MCP_URL &&
      Boolean(env.SUPABASE_URL || env.SUPABASE_ANON_KEY))) {
    if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
      throw new GareevConfigError('Local mode requires SUPABASE_URL and SUPABASE_ANON_KEY.');
    }
    return { mode: 'local' };
  }
  if (!token || !/^sk_[a-f0-9]{64}$/i.test(token)) {
    throw new GareevConfigError('Set GAREEV_MCP_API_KEY to the dedicated administrator key from your Gareev profile.');
  }
  const endpoint = env.GAREEV_MCP_URL?.trim() || HOSTED_MCP;
  if (!hostedEndpoints.has(endpoint)) {
    throw new GareevConfigError('GAREEV_MCP_URL must be the direct HTTPS /mcp endpoint on gareev.work or www.gareev.work.');
  }
  return { mode: 'hosted', endpoint, token };
}
