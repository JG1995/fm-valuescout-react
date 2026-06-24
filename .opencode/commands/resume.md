---
description: Resume work from a previous session's handoff summary
---

Read the file `/tmp/opencode/handoff.md` using the Read tool.

If the file exists, review the handoff summary and:
1. Acknowledge the context you've received
2. Confirm you understand the current state, what's done, and what's next
3. Ask the user what they'd like to work on, or suggest starting with the first item in "Next Steps"

If the file does not exist or is empty, tell the user that no handoff summary was found at `/tmp/opencode/handoff.md`. Suggest they check if the path is correct, or that the previous session may not have run `/handoff` before ending.
