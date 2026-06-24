---
description: Run all project linters, auto-fix where possible, and report remaining issues
---

Run every linter configured for this project. Auto-fix issues that can be auto-fixed, then
report remaining violations with suggested fixes and ask whether to attempt manual repairs.

The project has two toolchains: **Frontend** (TypeScript, JS, CSS — Biome, ESLint, aislop, slop)
and **Backend** (Rust — cargo fmt, cargo clippy, aislop, slop). Each phase runs both, and the
summary presents separate frontend and backend reports.

## Phase 1 — Format (Auto-fix)

Run formatting tools. These all auto-fix in place:

### Frontend

1. `bun run fix` — Biome/ultracite: formats JS, TS, JSON, CSS, MD files
2. `bun run lint:eslint:fix` — ESLint: fixes import sorting, architectural violations, naming issues

### Backend

1. `cargo fmt --manifest-path src-tauri/Cargo.toml` — rustfmt: formats all Rust sources in-place
   (skip this step if `src-tauri/` does not exist)

Report what was fixed (or "nothing to fix"), split by frontend / backend.

## Phase 2 — Type-Check

These checks are diagnostic-only and **cannot** auto-fix. DO NOT attempt to fix type errors
— list them and move on.

### Frontend

1. `npx tsc --noEmit` — TypeScript type checker (reads `tsconfig.json`)
   Report any type errors with file paths and line numbers.

### Backend

1. `cargo check --manifest-path src-tauri/Cargo.toml` — Rust type and borrow checker
   (skip this step if `src-tauri/` does not exist)
   Report any errors with file paths and line numbers.

## Phase 3 — Lint (Diagnostic)

Diagnostic linters catch code smells, complexity violations, naming issues, and architectural
rule breaks.

### Frontend

1. Run `bun run lint:eslint` (full output). This checks:
   - Unidirectional imports (shared → features → app) via `eslint-plugin-boundaries`
   - File and folder naming conventions via `eslint-plugin-check-file`
   - TypeScript type safety via `typescript-eslint`
   - React correctness via `eslint-plugin-react`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`

### Cross-language (TypeScript + Rust)

These tools scan both frontend and backend sources in one pass.

2. Run `bunx aislop scan` (full output). This checks AI-specific patterns, security, and code quality:
   - AI Slop: narrative comments, swallowed exceptions, `as any` casts, TODO stubs, hallucinated imports
   - Security: eval, innerHTML, hardcoded secrets, SQL/shell injection, vulnerable dependencies
   - Code Quality: function/file size, deep nesting, unused declarations, dependency hygiene
   - 0–100 score (quality gate threshold: 70)

3. Run `slop lint` (full human output, not `--output quiet`). This checks:
   - Complexity (CCX, CogC, NPath, WMC)
   - Duplication (Type-2 clones)
   - Hotspots (churning complex files)
   - Information metrics (volume, difficulty, magic literals)
   - Lexical quality (stutter, verbosity, tersity)
   - 25 rules total

### Backend

4. `cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings` — Rust linter with
   all warnings promoted to errors
   (skip this step if `src-tauri/` does not exist)

## Phase 4 — Summarize

Parse ALL output from Phases 1-3 into a structured summary with separate frontend and
backend report sections:

```
## Lint Summary

### Auto-fixed (already resolved)

**Frontend**
- [count] formatting issues fixed by Biome
- [count] import/architectural issues fixed by ESLint

**Backend**
- [count] formatting issues fixed by rustfmt

---

### Frontend Report

#### Errors (must fix — will block commit)
| Tool | File | Issue | Suggested Fix |
|------|------|-------|---------------|
| eslint | path:line | Cross-feature import | Move import to app-level composition |
| eslint | path:line | Invalid file name | Rename to kebab-case |
| aislop | path:line | hallucinated-import | Remove or replace with real import |
| aislop | path:line | hardcoded-secret | Move to environment variable |
| slop | path:line | CCX 18 > 6 | Extract lines X-Y into helper function `name()` |
| tsc  | path:line | Type error: ... | [add type annotation / fix mismatch] |

#### Warnings (should fix)
| Tool | File | Issue | Suggested Fix |
|------|------|-------|---------------|
| aislop | path:line | narrative-comment | Remove comment (code is self-explanatory) |
| aislop | path:line | swallowed-exception | Add proper error handling or logging |
| aislop | path:line | unsafe-type-assertion | Use type guard or narrow the type |
| slop | path:line | magic literals (5 > 3) | Extract constants: `TIMEOUT_MS`, `RETRY_COUNT` |
| slop | path:line | stutter: `user_update_user` | Rename to `update_user` |

#### Advisory (review at your discretion)
| Tool | File | Issue |
|------|------|-------|
| slop | path | hotspot: 45 CCX + 367 LOC growth |
| slop | path | orphan: unreferenced symbol `legacy_handler` |

#### Clean
- [list any frontend lint categories that passed with zero violations]

---

### Backend Report

#### Errors (must fix — will block commit)
| Tool | File | Issue | Suggested Fix |
|------|------|-------|---------------|
| clippy | path:line | unnecessary clone | Remove `.clone()` call |
| cargo check | path:line | mismatched types | Fix type mismatch |
| aislop | path:line | hallucinated-import | Remove or replace with real import |
| aislop | path:line | hardcoded-secret | Move to environment variable |
| slop | path:line | CCX 12 > 6 | Extract lines X-Y into helper function `name()` |

#### Warnings (should fix)
| Tool | File | Issue | Suggested Fix |
|------|------|-------|---------------|
| clippy | path:line | redundant closure | Simplify to method reference |
| aislop | path:line | rust-non-test-unwrap | Use `?` or match with proper error handling |
| aislop | path:line | swallowed-exception | Add proper error handling or logging |
| slop | path:line | magic literals (5 > 3) | Extract constants |

#### Advisory (review at your discretion)
| Tool | File | Issue |
|------|------|-------|
| slop | path | hotspot: 30 CCX + 200 LOC growth |

#### Clean
- [list any backend lint categories that passed with zero violations]
```

If the summary contains any errors or warnings, **ask the user**:

> "Found [N] error(s) and [M] warning(s) across frontend and backend. I can attempt to fix the following automatically:
> - [list issues the agent can fix: rename identifiers, extract functions, remove unused imports, etc.]
> Which issues should I address?"

**Wait for explicit confirmation before making ANY fixes.**

## Rules

- NEVER modify code during Phase 4 unless the user confirms.
- Prefer one issue per fix. Do not batch unrelated changes.
- After each fix, re-run the relevant linter to confirm the issue is resolved.
- If a fix fails or isn't straightforward, report it and move on.
- slop exit codes: 0 = clean, 1 = violations, 2 = tool error. Exit 2 → report the error.
- Biome's `bun run check` exit code 1 = issues found (not a crash). Exit 2 = crash.
- `cargo clippy` exit codes: 0 = clean, 101 = warnings/errors found.
- `cargo fmt --check` exit codes: 0 = clean, 1 = formatting differences found.
