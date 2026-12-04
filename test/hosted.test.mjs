import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { z } from 'zod';
import { HOSTED_MCP, resolveConfig } from '../build/config.js';
import { createHostedServer, protectedFetch } from '../build/hosted.js';

const token = 'sk_' + 'a'.repeat(64);
const config = { mode: 'hosted', endpoint: HOSTED_MCP, token };

test('hosted requires a dedicated key and preserves old Supabase configurations', () => {
  assert.deepEqual(resolveConfig([], { GAREEV_MCP_API_KEY: token }), config);
  const legacy = { SUPABASE_URL: 'https://test.supabase.co', SUPABASE_ANON_KEY: 'fixture' };
  assert.deepEqual(resolveConfig([], legacy), { mode: 'local' });
  assert.deepEqual(resolveConfig(['--local'], { ...legacy, GAREEV_MCP_API_KEY: token }), { mode: 'local' });
  assert.throws(() => resolveConfig(['--hosted'], legacy), /GAREEV_MCP_API_KEY/);
  assert.throws(() => resolveConfig([], {}), /GAREEV_MCP_API_KEY/);
  for (const url of ['http://gareev.work/mcp', 'https://example.org/mcp', 'https://gareev.work/mcp?example=1']) {
    assert.throws(() => resolveConfig([], { GAREEV_MCP_API_KEY: token, GAREEV_MCP_URL: url }), /direct HTTPS/);
  }
});

test('Bearer credential stays on the exact allowed address and redirects are disabled', async () => {
  let calls = 0;
  const fetch = protectedFetch(config, async (input, init) => {
    calls++;
    assert.equal(input.toString(), HOSTED_MCP);
    assert.equal(init.headers.get('authorization'), 'Bearer ' + token);
    assert.equal(init.redirect, 'error');
    throw new Error('redirect unavailable');
  });
  await assert.rejects(fetch('https://example.org/mcp'), /Unexpected/);
  await assert.rejects(fetch(HOSTED_MCP), /redirect unavailable/);
  assert.equal(calls, 1);
});

async function withClient(fetchImpl, fn) {
  const downstream = new Client({ name:'integration-client',version:'1' });
  const gateway = createHostedServer(config, fetchImpl);
  const [a,b] = InMemoryTransport.createLinkedPair();
  await gateway.connect(a);
  await downstream.connect(b);
  try { await fn(downstream); } finally { await downstream.close(); await gateway.close(); }
}

test('bridge preserves a remote tool schema and forwards a call end-to-end', async () => {
  const seen = [];
  await withClient(async (input, init) => {
    assert.equal(init.headers.get('authorization'), 'Bearer ' + token);
    assert.equal(init.redirect, 'error');
    const req = new Request(input, init);
    if (req.method !== 'POST') return new Response(null, { status:405 });
    const msg = await req.clone().json();
    seen.push(msg.method);
    const fixture = new McpServer({ name:'mock-gareev', version:'1' });
    fixture.registerTool('create_blog_post', {
      description:'Create a draft in the fixture', inputSchema: { title:z.string() },
      annotations: { readOnlyHint: false }
    }, async ({title}) => ({ content:[{ type:'text', text:title+': draft' }] }));
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator:undefined, enableJsonResponse:true });
    await fixture.connect(transport);
    const res = await transport.handleRequest(req);
    const bytes = res.body ? await res.arrayBuffer() : null;
    await fixture.close();
    return new Response(bytes, { status:res.status, headers:res.headers });
  }, async client => {
    const listed = await client.listTools();
    assert.equal(listed.tools[0].name, 'create_blog_post');
    assert.equal(listed.tools[0].inputSchema.properties.title.type, 'string');
    assert.equal(listed.tools[0].annotations.readOnlyHint, false);
    const result = await client.callTool({ name:'create_blog_post', arguments:{title:'Demo'} });
    assert.equal(result.content[0].text, 'Demo: draft');
  });
  assert.ok(seen.includes('initialize') && seen.includes('tools/list') && seen.includes('tools/call'));
});

test('authentication rejection is returned without exposing secret or upstream details', async () => {
  await withClient(async () => new Response('untrusted response '+token, { status:401 }), async client => {
    await assert.rejects(client.listTools(), err => {
      assert.match(err.message, /Gareev rejected the API key/);
      assert.ok(!err.message.includes(token) && !err.message.includes('untrusted response'));
      return true;
    });
  });
});

test('entry point reports version and missing credentials without writing to protocol stdout', () => {
  const node = process.execPath;
  const manifest = spawnSync(node,['build/index.js','--version'],{ encoding:'utf8' });
  assert.equal(manifest.status,0);
  assert.equal(manifest.stdout.trim(), JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version);
  const invalid = spawnSync(node,['build/index.js','--hosted'],{ encoding:'utf8',env:{ PATH:process.env.PATH } });
  assert.equal(invalid.status,1);
  assert.equal(invalid.stdout,'');
  assert.match(invalid.stderr,/GAREEV_MCP_API_KEY/);
});

test('legacy stdio starts and exposes tools without contacting Supabase', async () => {
  const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js');
  const transport = new StdioClientTransport({
    command: process.execPath, args:['build/index.js','--local'], stderr:'pipe',
    env: { SUPABASE_URL:'https://example.supabase.co', SUPABASE_ANON_KEY:'fixture' },
  });
  const client = new Client({ name:'legacy-smoke',version:'1' });
  try {
    await client.connect(transport);
    assert.equal((await client.listTools()).tools.length,8);
  } finally { await client.close(); }
});
