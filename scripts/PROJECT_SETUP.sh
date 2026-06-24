#!/bin/bash
set -euo pipefail

# ==============================================================================
# Project setup — runs on every container start (postStartCommand).
# All operations are idempotent and safe to repeat.
# ==============================================================================

# ---------------------------------------------------------------------------
# 1. Mark the workspace as a git safe directory
# ---------------------------------------------------------------------------
# Fixes "dubious ownership" errors when the container user differs from the
# host user that owns the mounted volume.
git config --global --add safe.directory "$(pwd)"

# ---------------------------------------------------------------------------
# 1a. Set git identity if not already configured
# ---------------------------------------------------------------------------
# Prevents "unable to auto-detect email address" errors on first commit.
# Override locally if you need a different identity per-repo.
if [ -z "$(git config --global user.email)" ]; then
  git config --global user.email "jonas@greve.com"
  git config --global user.name "Jonas Greve"
fi


# ---------------------------------------------------------------------------
# 1b. Initialize git repo if not already present
# ---------------------------------------------------------------------------
# Husky requires a git repository to install hooks into .git/hooks/.
# On first start from a fresh template checkout, .git may not exist yet.
if [ ! -d .git ]; then
  git init
fi

# ---------------------------------------------------------------------------
# 2. Install JS dependencies
# ---------------------------------------------------------------------------
# node_modules may not persist across container rebuilds.
if [ ! -d "node_modules" ] || [ "package.json" -nt "node_modules/.package-lock.json" ]; then
  bun install
fi

# ---------------------------------------------------------------------------
# 3. Initialize CodeGraph index if not present
# ---------------------------------------------------------------------------
# The index persists via the workspace mount, so this only runs on fresh
# clones. Existing indexes are kept fresh by CodeGraph's auto-sync on MCP
# server connect (size/mtime + content-hash reconciliation).
if [ ! -d ".codegraph" ] && command -v codegraph &>/dev/null; then
  codegraph init
fi

# ---------------------------------------------------------------------------
# 4. Start Switchboard Go proxy if keys are configured
# ---------------------------------------------------------------------------
# Rotates through multiple OpenCode Go API keys to expand usage limits.
# Requires SWITCHBOARD_UPSTREAM_KEYS in ~/.config/opencode_container/.env
if [ -n "${SWITCHBOARD_UPSTREAM_KEYS:-}" ]; then
  if ! pgrep -f switchboard-go > /dev/null 2>&1; then
    PROXY_API_KEY="${SWITCHBOARD_PROXY_KEY}" \
    OPENCODE_GO_API_KEYS="${SWITCHBOARD_UPSTREAM_KEYS}" \
    LISTEN_ADDR="127.0.0.1:9090" \
      switchboard-go &
    echo "Switchboard Go proxy started on :9090"
  fi
fi
