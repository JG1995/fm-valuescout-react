---
description: Summarize session context for handoff to a new session
---

You are generating a handoff document for a future AI agent session that will resume your work.

Review the full conversation history and produce a structured summary. Be specific — exact file paths, line numbers, variable names, command outputs, and technical state. Not abstractions.

Write the summary to `/tmp/opencode/handoff.md` using the Write tool with the following structure:

```markdown
# Handoff Summary

## Goal
What we're trying to accomplish and why.

## Constraints & Preferences
Relevant rules, conventions, user preferences, or technical constraints discovered during this session.

## Progress

### Done
- [specific completed work with file references]

### In Progress
- [what was being worked on when this session ends]

### Pending
- [known upcoming work not yet started]

## Key Decisions
Important decisions made and the reasoning behind them.

## Critical Context
Anything a future agent needs to know that isn't obvious from the code alone — gotchas, workarounds, partial state, environment details.

## Files Modified
List every file that was created or modified in this session, with a brief note on what changed.

## Next Steps
Ordered list of what the next session should tackle first.
```

After writing the file, tell the user:
- The handoff summary has been saved to `/tmp/opencode/handoff.md`
- Start a new session with `/new` (or restart opencode)
- Run `/resume` in the new session to pick up where you left off

Note: `/tmp/opencode/handoff.md` is ephemeral — it will not survive a system reboot. If you need persistence, copy it elsewhere before rebooting.
