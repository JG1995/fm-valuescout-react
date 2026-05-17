#!/bin/bash
set -euo pipefail

# ==============================================================================
# MCP server setup — pre-installs all configured MCP packages so they're ready
# immediately when opencode starts (no first-run download delay).
#
# Run after a container rebuild or whenever MCP servers fail to connect.
# Restart opencode after running this script.
# ==============================================================================

SCRIPTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPTS_DIR/.." && pwd)"
MCP_CONFIG="$PROJECT_ROOT/.opencode/mcp.json"
WARNINGS=()

# ---------------------------------------------------------------------------
# Prerequisites
# ---------------------------------------------------------------------------
for cmd in node npm; do
  if ! command -v "$cmd" &>/dev/null; then
    echo "ERROR: $cmd is not installed. Install Node.js first." >&2
    exit 1
  fi
done

if ! command -v uv &>/dev/null; then
  echo "ERROR: uv is not installed. Install uv first: https://docs.astral.sh/uv/" >&2
  exit 1
fi

if [ ! -f "$MCP_CONFIG" ]; then
  echo "ERROR: MCP config not found at $MCP_CONFIG" >&2
  exit 1
fi

if ! node -e "JSON.parse(require('fs').readFileSync('$MCP_CONFIG','utf8'))" 2>/dev/null; then
  echo "ERROR: $MCP_CONFIG is not valid JSON" >&2
  exit 1
fi

# ---------------------------------------------------------------------------
# 1. Context7 — library documentation lookup
# ---------------------------------------------------------------------------
# npm package: @upstash/context7-mcp
# Requires: CONTEXT7_API_KEY env var
# ---------------------------------------------------------------------------
echo "==> Installing Context7 MCP server..."
npm install -g @upstash/context7-mcp 2>&1 | tail -1

if [ -z "${CONTEXT7_API_KEY:-}" ]; then
  WARNINGS+=("CONTEXT7_API_KEY is not set — Context7 will not authenticate. Export it before starting opencode.")
fi

# ---------------------------------------------------------------------------
# 2. Tauri MCP — Tauri v2 development tools
# ---------------------------------------------------------------------------
# npm package: @hypothesi/tauri-mcp-server
# ---------------------------------------------------------------------------
echo "==> Installing Tauri MCP server..."
npm install -g @hypothesi/tauri-mcp-server 2>&1 | tail -1

# ---------------------------------------------------------------------------
# 3. jCodeMunch — code indexing and symbol search
# ---------------------------------------------------------------------------
# Python package: jcodemunch-mcp (run via uvx)
# ---------------------------------------------------------------------------
echo "==> Installing jCodeMunch MCP server..."
uv tool install jcodemunch-mcp 2>&1 | tail -1

# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------
echo ""
echo "MCP server installation complete."
echo ""

if [ ${#WARNINGS[@]} -gt 0 ]; then
  echo "Warnings:"
  for w in "${WARNINGS[@]}"; do
    echo "  - $w"
  done
  echo ""
fi

echo "Restart opencode to activate the MCP servers."
