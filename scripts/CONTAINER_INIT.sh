#!/bin/bash
set -euo pipefail

# ==============================================================================
# Container initialization — runs once when the devcontainer is first created.
# Only handles runtime setup that cannot be baked into the Docker image:
#   - script permissions (git doesn't preserve the executable bit)
#   - WSL2 zone-identifier cleanup
#
# System deps (apt-get, bun, uv, pre-commit) live in .devcontainer/Dockerfile.
# To add project-specific runtimes, edit the Dockerfile — not this script.
# ==============================================================================

# Resolve script locations relative to this file
SCRIPTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPTS_DIR/.." && pwd)"

# ---------------------------------------------------------------------------
# 1. Fix script permissions
# ---------------------------------------------------------------------------
# Git doesn't preserve the executable bit, so freshly cloned .sh files may
# not be runnable with ./script syntax. This ensures they all have +x.
bash "$SCRIPTS_DIR/FIX_PERMISSIONS.sh"

# ---------------------------------------------------------------------------
# 2. Clean Windows Zone.Identifier files (WSL2 nuisance)
# ---------------------------------------------------------------------------
# WSL2 attaches :Zone.Identifier NTFS alternate data streams to files
# copied from Windows. These show up as separate files in Linux and
# can confuse tooling. Remove them on container creation.
bash "$SCRIPTS_DIR/DELETE_ZONE_IDENTIFIER.sh"

# ---------------------------------------------------------------------------
# 3. Register Basic Memory project
# ---------------------------------------------------------------------------
# Basic Memory stores agent memory as Markdown files in .opencode/memory/.
# The binary is installed by the Dockerfile, but the project registration
# (name → path mapping) lives in ~/.basic-memory/config.json, which is
# machine-specific and not synced by git. Register it here so a fresh
# container is ready to use without manual setup.
#
# The project name is project-specific — change "grimoire-md" below to match
# your project's name when adapting this script.
BM_PROJECT_NAME="fm-valuescout"
BM_PROJECT_PATH="$PROJECT_ROOT/.opencode/memory"

if command -v basic-memory >/dev/null 2>&1; then
  if ! basic-memory project list --json 2>/dev/null | grep -q "\"$BM_PROJECT_NAME\""; then
    basic-memory project add "$BM_PROJECT_NAME" "$BM_PROJECT_PATH" --default --local
    echo "Basic Memory project '$BM_PROJECT_NAME' registered."
  else
    echo "Basic Memory project '$BM_PROJECT_NAME' already registered."
  fi
else
  echo "Warning: basic-memory not found on PATH. Skipping project registration."
fi

echo "Container initialization complete."
