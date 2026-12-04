import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ErrorCode, ListToolsRequestSchema, McpError } from '@modelcontextprotocol/sdk/types.js';
import type { HostedConfig } from './config.js';
import { VERSION } from './version.js';

const fixedOrigin = 'https://gareev.work';
const wwwOrigin = 'https://www.gareev.work';

class HostedRequestError extends Error {
  constructor(readonly status: number) { super('Gareev MCP request failed'); }
}

export function hostedFailure(error: unknown): string {
  if (error instanceof HostedRequestError && error.status === 401) {
    return 'Gareev rejected the API key. Create or renew a key named Gareev MCP in your Gareev profile.';
  }
  if (error instanceof HostedRequestError && error.status === 403) {
    return 'Gareev MCP requires a dedicated administrator key.';
  }
  return 'Could not complete the request to gareev.work/mcp.';
}

export function protectedFetch(config: HostedConfig, fetchImpl: typeof fetch = globalThis.fetch): typeof fetch {
  const endpoint = new URL(config.endpoint);
  if (![fixedOrigin, wwwOrigin].includes(endpoint.origin) || endpoint.href !== endpoint.origin + '/mcp') {
    throw new Error('Unexpected Gareev MCP endpoint.');
  }
  return async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    if (url.href !== endpoint.href) throw new Error('Unexpected Gareev MCP endpoint.');
    const headers = new Headers(input instanceof Request ? input.headers : undefined);
    new Headers(init?.headers).forEach((value, name) => headers.set(name, value));
    headers.set('authorization', 'Bearer ' + config.token);
    const response = await fetchImpl(input, { ...init, headers, redirect: 'error' });
    if ([401, 403].includes(response.status)) {
      await response.body?.cancel().catch(() => undefined);
      // Do not let OAuth discovery or an upstream error body reuse this API key.
      throw new HostedRequestError(response.status);
    }
    return response;
  };
}

export function createHostedServer(config: HostedConfig, fetchImpl?: typeof fetch): Server {
  const server = new Server({ name: 'gareev-app-mcp', version: VERSION }, { capabilities: { tools: {} } });
  let connected: Promise<Client> | undefined;
  const getClient = () => {
    if (!connected) {
      const remote = new Client({ name: 'gareev-app-mcp', version: VERSION }, { capabilities: {} });
      const transport = new StreamableHTTPClientTransport(new URL(config.endpoint), {
        fetch: protectedFetch(config, fetchImpl),
      });
      connected = remote.connect(transport).then(() => remote, async (err: unknown) => {
        await remote.close().catch(() => undefined);
        connected = undefined;
        throw err;
      });
    }
    return connected;
  };
  server.setRequestHandler(ListToolsRequestSchema, async ({ params }, { signal }) => {
    try {
      const client = await getClient();
      return await client.listTools(params?.cursor ? { cursor: params.cursor } : undefined, { signal });
    } catch (err) {
      throw new McpError(ErrorCode.InternalError, hostedFailure(err));
    }
  });
  server.setRequestHandler(CallToolRequestSchema, async ({ params }, { signal }) => {
    try {
      const client = await getClient();
      return await client.callTool({ name: params.name, arguments: params.arguments }, undefined, { signal });
    } catch (err) {
      return { isError: true, content: [{ type: 'text', text: hostedFailure(err) }] };
    }
  });
  server.onclose = () => {
    void connected?.then(client => client.close(), () => undefined).catch(() => undefined);
  };
  return server;
}
