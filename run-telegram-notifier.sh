#!/bin/bash
set -euo pipefail

NODE_BIN_DEFAULT="/Users/thibautrey/.nvm/versions/node/v22.18.0/bin/node"
if [[ -x "$NODE_BIN_DEFAULT" ]]; then
  NODE_BIN="$NODE_BIN_DEFAULT"
else
  NODE_BIN="$(command -v node || true)"
fi
NODE_DIR="$(dirname "${NODE_BIN:-node}")"
PATH="${NODE_DIR}:/usr/local/bin:/usr/bin:/bin:${PATH:-}"

ds="$(cd "$(dirname "$0")" && pwd)"
cd "$ds"

"$NODE_BIN" scripts/notify-jarvis-telegram.js
