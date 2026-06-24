---
description: "Prompt and workflow for generating conventional commit messages with multi-commit analysis. Analyzes changes since the last commit, determines logical grouping, proposes a plan for user approval, and executes the approved plan while adhering to Conventional Commits."
---

Generate conventional commit messages by analyzing changes, grouping them logically, proposing a plan for user approval, and executing the approved plan.

## ALWAYS REMEMBER

**NEVER autonomously stage, commit, or push code to version control. All commits must be explicitly approved by the human operator.**

### Procedure

Follow this three-phase workflow to analyze changes, propose a commit plan, and execute with user approval.

#### Phase 1 — Analyze

1. **Run `git status`** to review all changed files.
2. **Run `git diff`** (unstaged changes) and **`git diff --staged`** (already staged changes) to inspect all modifications.
3. **Group changes into logical units** based on:
   - Type of change (feat, fix, refactor, docs, chore, etc.)
   - Affected scope/module (e.g., parser, ui, api)
   - Concern separation (infrastructure vs feature work)
4. **Order groups from least risky to most risky**: `chore` → `docs` → `style` → `refactor` → `perf` → `test` → `fix` → `feat` → `BREAKING CHANGE`.

#### Phase 2 — Propose

5. **Present a structured plan to the user** showing:

   **If proposing a single commit:**
   - Type, scope, and description
   - Files to be staged
   - Proposed commit message
   - Rationale for keeping as one commit

   **If proposing multiple commits:**
   - Number of commits
   - For each commit (in order):
     - Commit number (1, 2, 3, ...)
     - Type, scope, and description
     - Files to be staged for this commit
     - Proposed commit message
   - Rationale for splitting

6. **Wait for user approval.** The user may:
   - Accept the plan as proposed
   - Request modifications to commit grouping, messages, or ordering
   - Request to merge commits into one
   - Cancel the operation

   **DO NOT proceed until user explicitly approves.**

#### Phase 3 — Execute

7. **Before staging**, run validation to catch failures before the commit:

   - **If any Rust files changed** (`src-tauri/`): run `cargo check` and `cargo test`
     in `src-tauri/`. This catches compile errors and test regressions.
   - **If any TypeScript files changed** (`src/`): run `bun run typecheck`. This
     catches type errors not covered by Biome formatting/linting.

   JS/TS formatting and lint auto-fix is handled by Biome via the Husky +
   lint-staged pre-commit hook at commit time. Project-wide code quality
   (complexity, duplication, hotspots) is enforced by `slop lint` in the same
   hook, so no manual format or quality step is needed.

   If validation fails, fix the errors before proceeding to stage.

8. **For each approved commit** (in the agreed order):
   - Stage the relevant files: `git add <file1> <file2> ...`
   - Execute the commit: `git commit -m "type(scope): description"`
   - Confirm the commit was created successfully

9. **Provide a completion summary** listing all commits created with their hashes and messages.

### Decision Criteria for Splitting

**SHOULD split into separate commits when:**

- Changes span multiple types (e.g., a new feature mixed with a bug fix)
- Changes affect distinct scopes/modules with no logical coupling
- Infrastructure/tooling changes are mixed with feature work
- Documentation changes are mixed with code changes
- Splitting would create cleaner, more atomic change units

**Exception — Memory files always stay with their commit:**

Basic Memory notes (`.opencode/memory/notes/`) created as part of a task are
artifacts of that task. They should be staged and committed **alongside the
code changes they document**, not split into a separate `docs` commit. Memory
files record decisions, context, and findings that only make sense in the
context of the change they describe.

**MAY keep as a single commit when:**

- All changes are tightly coupled (e.g., a feature and its direct tests)
- Splitting would leave any intermediate commit in a broken state
- Changes are small and logically unified
- The changes are part of an indivisible unit (e.g., a rename with its necessary code updates)

### Commit Message Structure

Each commit message MUST follow this format:

```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

Allowed types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.

### Examples

```
feat(parser): add ability to parse arrays
fix(ui): correct button alignment
docs: update README with usage instructions
refactor(api): streamline data processing
chore: update dependencies
feat!: send email on registration
```

Use `!` after the type/scope to mark a breaking change. Breaking changes can also be noted in the footer with `BREAKING CHANGE:`.

### Validation Rules

- **type** — Must be one of the allowed types.
- **scope** — Optional, but recommended for clarity. Use parentheses: `(scope)`.
- **description** — Required. Use the imperative mood (e.g., "add", not "added").
- **body** — Optional. One blank line after description. Use for additional context.
- **footer** — Optional. One blank line after body. Use for breaking changes or issue references.

### Reference

For the complete Conventional Commits 1.0.0 specification, see `.opencode/commands/reference/conventional-commits.md`.
