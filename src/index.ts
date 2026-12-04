#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { resolveConfig } from './config.js';
import { createHostedServer, hostedFailure } from './hosted.js';

const argv = process.argv.slice(2);
if (argv.length === 1 && ['--version', '-v'].includes(argv[0])) {
  const { VERSION } = await import('./version.js');
  console.log(VERSION);
} else if (argv.length === 1 && ['--help', '-h'].includes(argv[0])) {
  console.log('Gareev MCP: use GAREEV_MCP_API_KEY for https://gareev.work/mcp, or --local for a configured Supabase instance.');
} else {
  try {
    const config = resolveConfig(argv, process.env);
    if (config.mode === 'local') {
      await import('./local.js');
    } else {
      const server = createHostedServer(config);
      await server.connect(new StdioServerTransport());
    }
  } catch (error) {
    console.error(error instanceof Error && error.name === 'GareevConfigError' ? error.message : hostedFailure(error));
    process.exitCode = 1;
  }
}
