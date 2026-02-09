#!/bin/bash
set -euo pipefail

AGENT_HQ_PORT=${AGENT_HQ_PORT:-${PORT:-4000}}

NODE_BIN_DEFAULT="/Users/thibautrey/.nvm/versions/node/v22.18.0/bin/node"
if [[ -x "$NODE_BIN_DEFAULT" ]]; then
  NODE_BIN="$NODE_BIN_DEFAULT"
else
  NODE_BIN="$(command -v node || true)"
fi
NODE_DIR="$(dirname "${NODE_BIN:-node}")"
PATH="${NODE_DIR}:/usr/local/bin:/usr/bin:/bin:${PATH:-}"

ds="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$ds/.." && pwd)"
cd "$ds"

npm --prefix frontend-react install
npm --prefix frontend-react run build

env AGENT_HQ_PORT="$AGENT_HQ_PORT" "$NODE_BIN" backend/server.js
