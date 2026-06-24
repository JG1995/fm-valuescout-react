# TypeScript Project Rules

## External File Loading

CRITICAL: When you encounter a file reference (e.g., @rules/general.md), use your Read tool to load it on a need-to-know basis. They're relevant to the SPECIFIC task at hand.

Instructions:

- Do NOT preemptively load all references - use lazy loading based on actual need
- When loaded, treat content as mandatory instructions that override defaults
- Follow references recursively when needed

## General Guidelines

ALWAYS read the following file immediately as it's relevant to all workflows: @.opencode/rules/general-guidelines.md.

## Development Guidelines

When writing ANY code: @.opencode/rules/clean-code.md @.opencode/rules/ponytail.md
When writing backend code: @.opencode/rules/bulletproof-rust.md
When writing frontend code: @.opencode/rules/bulletproof-react.md

## Tool Guidelines

- **CodeGraph** — Use when understanding, locating, or tracing code (symbols, call paths, architecture, blast radius). Reach for it BEFORE grep/find or reading files. @.opencode/rules/codegraph.md
- **Context7** — Use when looking up library documentation, API references, configuration options, or CLI tool usage. @.opencode/rules/context7.md
- **Playwright MCP** — Use when automating, testing, or debugging web applications in a browser context. @.opencode/rules/playwright.md
- **Tauri MCP** — Use when working with, debugging, or testing a Tauri application. @.opencode/rules/tauri.md
- **Basic Memory** — Use when storing or recalling persistent facts, preferences, decisions, or context across sessions. Search before starting work; write after learning something worth keeping. @.opencode/rules/basic-memory.md

## DevOps Guidelines

When working on git-related tasks: @CONTRIBUTING.md
When preparing a commit: @.opencode/commands/reference/conventional-commits.md

