<p align="center">
  <img src="./assets/valuescout_logo.png" alt="FM ValueScout" width="120" />
</p>

<h1 align="center">FM ValueScout</h1>

<p align="center">
  <strong>Moneyball-style scouting for Football Manager</strong>
</p>

<p align="center">
  A companion app that identifies statistically excellent but undervalued players — replacing the manual export-to-spreadsheet workflow with purpose-built analysis, ranking, and squad management in one place.
</p>

---

## Features

### CSV Data Import

Import player data directly from Football Manager's CSV exports. The parser handles semicolon-delimited files with 80+ columns, variable currency formats, transfer value ranges, wage denominations, and optional columns (CA/PA). Both **scouting** (full database) and **squad** (your team only) sources are supported with smart merge logic — squad data is preserved when re-importing scouting data. Import progress is shown in real time.

### Moneyball Scouting

The core scouting feature with two modes:

- **Database View** — A high-density, virtualized table of every player in the database with color-coded percentile scores per metric. Sortable by any column, with click-through to player profiles.
- **Role Search** — Select a position from a visual pitch, choose in-possession and out-of-possession archetypes, and set the blending weight between them. Results show quality scores and value-adjusted scores (cheaper players receive up to a ×1.5 multiplier, expensive players are discounted to ×0.5). Toggle the comparison pool between same-position and all-players percentiles.

Scouting view configurations (column layouts, archetype selections) can be saved, loaded, and managed.

### Player Profiles

A dedicated deep-dive page for any player:

- **Bio panel** — Name, nationality, club, division, age, height, footedness, positions, CA/PA, market value, wage, contract expiry, and average rating.
- **Radar chart** — Six-category percentile visualization (Attacking, Creativity, Transition, Defence, Aerial, Discipline) with position-specific or all-players comparison.
- **Tactical fit gauge** — Shows how well the player fits each role in your active tactic, with color-coded quality tiers.
- **Position eligibility map** — Visual pitch highlighting which positions the player can play.
- **Metric category browser** — Tabbed view of all 80+ metrics organized into eight categories, with percentile toggling.

### Squad Management

Tie your own team into the analysis:

- **Squad hub** — Overview with average age, player count, and quick navigation.
- **Squad table** — The full roster with archetype-driven metric columns and color-coded percentiles.
- **Starting XI** — A visual pitch map showing your formation with player assignments. Click any position to see squad players ranked by quality score and assign them with priority levels (1st–4th choice).
- **Lineup optimizer** — One-click optimal XI generation using a Hungarian algorithm that maximizes archetype fit across all positions, respecting position eligibility and locked slots.
- **Recruitment gap analysis** — Identifies positions where the best available market player outperforms your current starter. Gaps are classified as Critical Need, High Priority, or Recommended, with direct navigation to the scouting view pre-configured for that role.

### Tactics Creator

Build and manage your formations on an interactive pitch:

- **Drag-and-drop positioning** with automatic zone snapping to valid position areas.
- **In-possession / out-of-possession phase toggle** — switch between phases with visual movement lines and ghost positions showing where players shift.
- **Per-position archetype assignment** from the full archetype library, with validation warnings for mismatches.
- Full CRUD for tactics: create, rename, duplicate, and delete.

### Archetype Editor

Archetypes define how players are evaluated for a specific role — each one is a weighted set of metrics. The app ships with 20+ built-in archetypes covering all standard FM positions (split into in-possession and out-of-possession variants):

- **Goalkeeper** — Traditional, Ball-Playing / Sweeper Keeper
- **Center Back** — Traditional, Ball-Playing
- **Full Back** — Standard, Offensive / Pressing, Defensive
- **Wing Back** — Standard, Offensive / Pressing, Tracking
- **Defensive Midfielder** — Defensive, Playmaker / Pressing, Covering
- **Central Midfielder** — All-Rounder, Box-to-Box, Playmaker / Covering
- **Winger** — Traditional, Goalscoring, Inside Forward / Offensive Outlet, Tracking
- **Attacking Midfielder** — Running, Playmaker / Offensive Outlet, Tracking
- **Striker** — Creative Forward, Goalscoring Forward / Offensive Outlet, Pressing Forward

Create **custom archetypes** from scratch or by duplicating existing ones. Set metric weights with sliders, choose eligible positions, and assign phases. Custom archetypes propagate immediately to any squad slot using them.

### Custom Metrics

Extend the metric library with your own formula-based computed metrics:

- **Formula editor** with `@metric_name` autocomplete — reference any existing metric and combine with arithmetic operators (`+`, `-`, `*`, `/`, parentheses).
- Formulas are evaluated server-side using the `evalexpr` engine, with derived columns added to the player data and percentile-ranked automatically.
- Auto-recompute triggers on every save or delete, keeping all scores in sync.
- Community presets are bundled and can be restored at any time.

### 100% Offline

All data stays on your machine. No external servers, no accounts, no telemetry. Configuration, archetypes, tactics, and lineups are persisted as JSON in the app data directory. Player data is held in-memory using Apache Arrow columnar format for high-performance analysis.

---

## Tech Stack

### Frontend

| Technology | Purpose |
|---|---|
| [React 19](https://react.dev) | UI framework |
| [TypeScript](https://typescriptlang.org) | Type safety |
| [Vite 8](https://vitejs.dev) | Build tool & dev server |
| [Tailwind CSS 4](https://tailwindcss.com) | Utility-first styling |
| [shadcn/ui](https://ui.shadcn.com) + [Radix UI](https://radix-ui.com) | Component library & primitives |
| [Zustand](https://zustand.docs.pmnd.rs) | Client state management |
| [TanStack Table](https://tanstack.com/table) + [Virtual](https://tanstack.com/virtual) | Data tables & virtualization |
| [Recharts](https://recharts.org) | Charts & radar plots |
| [React Hook Form](https://react-hook-form.com) + [Zod](https://zod.dev) | Form handling & validation |
| [React Router 7](https://reactrouter.com) | Routing |

### Backend (Tauri / Rust)

| Technology | Purpose |
|---|---|
| [Tauri v2](https://tauri.app) | Desktop app runtime |
| [Apache Arrow](https://arrow.apache.org) | Columnar in-memory data format for player records |
| [evalexpr](https://crates.io/crates/evalexpr) | Custom metric formula evaluation |
| [csv](https://crates.io/crates/csv) | FM CSV file parsing |

### Tooling

| Tool | Purpose |
|---|---|
| [Biome](https://biomejs.dev) via [ultracite](https://github.com/haydenbleasel/ultracite) | Linting & formatting |
| [Husky](https://typicode.github.io/husky) + [lint-staged](https://github.com/lint-staged/lint-staged) | Pre-commit hooks |
| [bun](https://bun.sh) | Package manager |

---

## Getting Started

### Prerequisites

1. Install the [Tauri v2 prerequisites](https://v2.tauri.app/start/prerequisites/) for your platform (Rust toolchain, system dependencies).
2. Install [bun](https://bun.sh).

### Install & Run

```bash
bun install
bun run tauri dev
```

This starts the Vite dev server and the Tauri window. The first build compiles the Rust backend, which may take a minute — subsequent starts are fast.

### Build for Production

```bash
bun run tauri build
```

---

## Project Structure

### Frontend (`src/`)

Follows the [bulletproof-react](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md) pattern:

```
src/
├── app/                # Application layer
│   ├── routes/         # Route definitions (lazy-loaded)
│   ├── router.tsx      # Router configuration
│   ├── provider.tsx    # Global providers
│   └── global.css      # Global styles
├── features/           # Feature modules
│   ├── import-csv/     # CSV import flow
│   ├── scouting-view/  # Scouting database & role search
│   ├── player-profile/ # Player deep-dive page
│   ├── squad/          # Squad hub, table, starting XI
│   ├── tactics-creator/# Interactive tactics builder
│   ├── archetype-editor/# Archetype CRUD
│   ├── custom-metrics/# Custom metric formula editor
│   └── errors/         # Error boundaries
├── components/         # Shared UI components
├── stores/             # Global Zustand stores
├── hooks/              # Shared React hooks
├── lib/                # Preconfigured library instances
├── types/              # Shared TypeScript types
├── util/               # Shared utility functions
└── testing/            # Test utilities & mocks
```

### Backend (`src-tauri/src/`)

```
src-tauri/src/
├── commands/           # Tauri IPC command handlers
│   ├── import.rs       # CSV import pipeline
│   ├── scores.rs       # Archetype scoring & percentiles
│   ├── profile.rs      # Player profile data
│   ├── lineup.rs       # Lineup optimizer (Hungarian algorithm)
│   ├── recruitment.rs  # Squad gap analysis
│   ├── tactics.rs      # Tactics CRUD & position resolution
│   ├── archetypes.rs   # Archetype CRUD
│   ├── custom_metrics.rs # Custom metric CRUD
│   ├── squad_config.rs # Squad configuration
│   ├── tactical_fit.rs # Player-to-tactic fit scoring
│   └── ...
├── analysis/           # Scoring, percentile, and value-adjustment logic
├── archetype/          # Archetype model & builtin definitions
├── metric/             # Metric model, categories, and formula evaluation
├── data/               # CSV parsing and Arrow schema
├── squad/              # Optimizer and lineup data structures
├── persistence.rs      # JSON file read/write utilities
└── state.rs            # Application state (Arrow RecordBatch storage)
```

---

## Development

| Command | Description |
|---|---|
| `bun run dev` | Start Vite dev server (frontend only) |
| `bun run tauri dev` | Start full app with hot reload |
| `bun run build` | Build frontend for production |
| `bun run tauri build` | Build standalone desktop app |
| `bun run check` | Check linting & formatting |
| `bun run fix` | Auto-fix linting & formatting issues |
| `bun run typecheck` | Run TypeScript type checking |

Pre-commit hooks run `ultracite fix` on staged files automatically via Husky + lint-staged.
