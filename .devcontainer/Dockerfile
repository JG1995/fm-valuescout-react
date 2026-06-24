FROM node:22-slim

# ==============================================================================
# System packages — edit this list to add project-specific runtimes
# (e.g. rustc, golang, python3-full, etc.)
# ==============================================================================
RUN apt-get update && apt-get install -y --no-install-recommends \
    bash \
    zsh \
    ca-certificates \
    curl \
    git \
    git-lfs \
    jq \
    python3-venv \
    unzip \
    chromium \
    libnss3 \
    libatk1.0-0 \
    libcups2 \
    libdrm2 \
    libxkbcommon0 \
    libxcomposite1 \
    libxdamage1 \
    libxrandr2 \
    libgbm1 \
    libpango-1.0-0 \
    libasound2 \
    libatspi2.0-0 \
    ripgrep \
    fd-find \
    && rm -rf /var/lib/apt/lists/*

# GitHub CLI — create PRs, manage issues, trigger workflows from the container
RUN curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg \
    | dd of=/usr/share/keyrings/githubcli-archive-keyring.gpg \
    && chmod go+r /usr/share/keyrings/githubcli-archive-keyring.gpg \
    && echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" \
    > /etc/apt/sources.list.d/github-cli.list \
    && apt-get update \
    && apt-get install -y --no-install-recommends gh \
    && rm -rf /var/lib/apt/lists/*

RUN git config --global init.defaultBranch main

# ==============================================================================
# Bun runtime
# ==============================================================================
RUN curl -fsSL https://bun.sh/install | bash
ENV PATH="/root/.bun/bin:${PATH}"

# ==============================================================================
# uv + agent-slop-lint (replaces pre-commit)
# ==============================================================================
RUN curl -LsSf https://astral.sh/uv/install.sh | sh
ENV PATH="/root/.local/bin:${PATH}"
RUN uv python install && uv tool install agent-slop-lint

# ==============================================================================
# Basic Memory — MCP memory server (Markdown-based, git-friendly)
# ==============================================================================
RUN uv tool install basic-memory

# ==============================================================================
# Opencode coding agent
# ==============================================================================
RUN /root/.bun/bin/bun install -g opencode-ai@latest

# ==============================================================================
# aislop — AI code quality gate (pre-commit, CI, agent hooks)
# Also installed as a devDependency; global ensures it survives rebuilds
# before `bun install` runs in PROJECT_SETUP.sh.
# ==============================================================================
RUN /root/.bun/bin/bun install -g aislop

# ==============================================================================
# CodeGraph — semantic code intelligence MCP server for opencode
# Self-contained binary (bundles own Node runtime); /root/.local/bin
# already on PATH (set by uv install above)
# ==============================================================================
RUN curl -fsSL https://raw.githubusercontent.com/colbymchenry/codegraph/main/install.sh | sh

# ==============================================================================
# ==============================================================================
# RTK — CLI proxy that reduces LLM token consumption by 60-90% (rtk-ai/rtk)
# ==============================================================================
RUN curl -fsSL https://raw.githubusercontent.com/rtk-ai/rtk/refs/heads/master/install.sh | sh

# ==============================================================================
# Switchboard Go — API key rotation proxy for OpenCode Go
# ==============================================================================
RUN curl -fsSL https://github.com/ArsalanDotMe/switchboard-go/releases/latest/download/switchboard-go_Linux_x86_64.tar.gz \
    | tar xz -C /usr/local/bin switchboard-go

# Project-specific runtimes — add yours below this line
# ==============================================================================

# Rust toolchain (stable)
RUN curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
ENV PATH="/root/.cargo/bin:${PATH}"
RUN rustup component add rustfmt clippy rust-analyzer

# Tauri system dependencies (Linux / devcontainer)
RUN apt-get update && apt-get install -y --no-install-recommends \
    libwebkit2gtk-4.1-dev \
    libjavascriptcoregtk-4.1-dev \
    libgtk-3-dev \
    libssl-dev \
    libayatana-appindicator3-dev \
    librsvg2-dev \
    build-essential \
    patchelf \
    && rm -rf /var/lib/apt/lists/*
# ==============================================================================
