#!/usr/bin/env bash
set -euo pipefail

if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
  echo 'Install Node.js 20 or newer first.' >&2
  exit 1
fi
if [ "$(node -p 'Number(process.versions.node.split(".")[0])')" -lt 20 ]; then
  echo 'Node.js 20 or newer is required.' >&2
  exit 1
fi

npm install -g @gareev/gareev-app-mcp
echo 'Installed. Set GAREEV_MCP_API_KEY in your MCP client, or use --local for your own Supabase.'
echo 'Setup: https://github.com/gareevart/gareev-app-mcp#readme'
