---
name: use-basic-memory
description: Use when storing or recalling persistent facts, preferences, decisions, or context across sessions. Search before starting work; write after learning something worth keeping.
alwaysApply: true
---

# Basic Memory MCP Usage Rule

## When to Use

- Starting a task that may have prior context, decisions, or constraints recorded in memory
- After learning a user preference, project convention, or architectural decision worth persisting
- Discovering a constraint, gotcha, or pattern that future sessions would benefit from knowing
- Recording the outcome of a completed task or investigation
- Recalling how a tool, workflow, or component was configured
- Cross-referencing related concepts via wikilinks (`[[Target]]`)

## Required Workflow

1. **Search before starting work** — use `search_notes` or `search` to check if memory already has relevant context before beginning a task. Don't re-derive from scratch what memory already holds.
2. **Write after learning** — use `write_note` to persist durable facts, decisions, or patterns after discovering them. Include a descriptive title, folder, and structured observations.
3. **Edit to update** — use `edit_note` to correct or refine existing notes rather than creating duplicates.
4. **Use relations** — add `## Relations` with `[[wikilinks]]` to connect related notes, enabling graph traversal.
5. **Format consistently** — YAML frontmatter (title, type, permalink, tags) + `## Observations` with `[category]` brackets + `## Relations` as wikilinks.

## Forbidden Alternatives

- **NEVER** re-derive context from scratch when memory has a relevant note — search first.
- **NEVER** store trivial, ephemeral, or task-specific details that won't matter in future sessions.
- **NEVER** store secrets, credentials, or sensitive data in memory notes.
- **NEVER** create duplicate notes when `edit_note` can update an existing one.
- **NEVER** use unstructured prose when the Observations + Relations format provides better recall.

## Fallback Policy

If the Basic Memory MCP server is unavailable or the `basic-memory` binary is not on PATH, state explicitly that persistent memory could not be accessed. Do not silently lose context — if a fact is worth persisting, mention it to the user so they can record it manually. The SQLite index is derived from Markdown files; if it becomes stale, `basic-memory reindex --full` rebuilds it.
