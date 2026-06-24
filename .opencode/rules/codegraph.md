---
name: use-codegraph
description: Use when understanding, locating, or tracing code — symbols, call paths, architecture, blast radius. Reach for it BEFORE grep/find or reading files.
alwaysApply: true
---

# CodeGraph Usage Rule

## When to Use

- Answering "how does X work?" or "where is X defined?" for any symbol, file, or code concept
- Understanding the call path between related symbols (who calls X, what X calls)
- Locating a function/method/class by name before reading files
- Surveying an unfamiliar area of the codebase before editing
- Checking the blast radius of a change (what calls the symbol you're about to modify)
- Reading a file's source with line numbers (faster than Read, with dependents attached)

## Required Workflow

1. **Check for `.codegraph/` directory** at the repo root first. If it does not exist, CodeGraph is not indexed — skip CodeGraph entirely and fall back to grep/Read. Indexing is the user's decision.
2. **Prefer `codegraph_explore`** for most questions — it returns the verbatim source of relevant symbols plus the call path between them in one call. Treat the shown source as already Read; do NOT re-open those files with Read.
3. **Use `codegraph_node`** to read a single symbol's source + callers/callees, or to read a whole file like Read (with line numbers + dependents). Pass `file` alone for file mode; pass `symbol` for symbol mode.
4. **Use `codegraph_search`** only for quick symbol name lookup when you need locations without source.
5. **Use `codegraph_callers`** to list functions that call a specific symbol — useful before modifying a function to understand blast radius.

## Forbidden Alternatives

- **NEVER** use `grep`/`find` to locate symbols when CodeGraph is indexed and `codegraph_search` or `codegraph_explore` can answer the question in one call.
- **NEVER** use `Read` to open a file for understanding when `codegraph_node` (file mode) returns the same bytes faster, with dependents attached.
- **NEVER** re-Read files that `codegraph_explore` already returned source for — the shown source is verbatim and Read-equivalent.
- **NEVER** use `codegraph_search` as a substitute for `codegraph_explore` when you need the actual source code — search returns locations only.

## Fallback Policy

If no `.codegraph/` directory exists at the repo root, CodeGraph is not indexed for this project. Fall back to `grep`, `glob`, and `Read` tools and state explicitly that CodeGraph was not used because the repo is not indexed. Do not attempt to run `codegraph` CLI commands to build an index — that is the user's decision.

If CodeGraph tools are listed but deferred (not loaded), load them by name via tool search before falling back.
