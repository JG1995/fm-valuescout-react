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

<br/>

---

<br/>

## BEFORE YOU BEGIN

> [!NOTE]
> I am a professional software developer by trade. While ValueScout is not "vibe-coded", much like essentially every other modern piece of software, it is developed and maintained with the help of AI tools. If that is a dealbreaker for you, that's alright - I wish you a pleasant day.

> [!CAUTION]
> This is an extremely early beta version of ValueScout - I have however decided to make it public to recieve early feedback on features and design. While I will do my best, I cannot guarentee functionality nor that your data is saved - Keep backups if at all possible.

<br/>

### Football Manager 2026 - Custom Views

<p align="center">
  <a href="https://www.mediafire.com/file/qqtacrglseago0t/ValueScout_-_Views.zip/file"><strong>DOWNLOAD THESE FM26 VIEW FILES</strong></a>
</p>

These files are .fmf files. This means that they go into your "views" folder, which is usually located at `\Documents\Sports Interactive\Football Manager 2026\editor data`, or whereever you've chosen to place your user data. But if you've placed it in at a non-default location, you probably don't need me to explain this to you.

Once they are located in this folder, open your Football Manager 2026 game. Load your save file, and go to "Squad" and "Recruitment -> Player Database". Right-click the column headers, and press "Import Views" - Find the ones you just saved there, and they're in!

<br/>

### FM26 Player Export by vinteset

Since Sports Interactive decided to remove the ability to export player data, in order to export the CSV files required by ValueScout. To install this, go to [the FM26 Player Export page](https://www.fmscout.com/a-fm26-player-csv-export.html), and follow the instructions there! Unfortunately, I am not able to provide support for this installation process, as it is not a part of ValueScout, just a pre-requisite.

<br/>

---

<br/>

## Features

<br/>

### CSV Data Import

Import player data directly from Football Manager's CSV exports. The views by default contain IGE-enabled columns, such as CA, PA or Asking Price. However, if you do not have IGE enabled in your game, ValueScout will gracefully manage without. Both **scouting** (full database) and **squad** (your team only) sources are supported with smart merge logic — squad data is preserved when re-importing scouting data. Import progress is shown in real time. So if you have a new data file the following season, just import it - ValueScout will handle the rest.

<br/>

### Moneyball Scouting

<p align="center">
  <img src="docs/images/demo-scouting.png" alt="ValueScout Moneyball Scouting View" />
</p>

The core scouting feature, which allows you to select a position from a visual pitch, choose in-possession and out-of-possession archetypes, and set the blending weight between them. Results show quality scores and value-adjusted scores (cheaper players receive up to a ×1.5 multiplier, expensive players are discounted to ×0.5). Toggle the comparison pool between same-position and all-players percentiles.

Scouting view configurations (column layouts, archetype selections) can be saved, loaded, and managed, just like in FM itself.

<br/>

### Player Profiles

> [!NOTE]
> Honest talk: The "Player Profiles" are very much a WIP, and will change a LOT depending on what sort of functionality people want. It's no work of art currently, so bear with me here.

<p align="center">
  <img src="docs/images/demo-player.png" alt="ValueScout Player Profile" />
</p>

A dedicated deep-dive page for any player:

- **Bio panel** — Name, nationality, club, division, age, height, footedness, positions, CA/PA, market value, wage, contract expiry, and average rating.
- **Radar chart** — Six-category percentile visualization (Attacking, Creativity, Transition, Defence, Aerial, Discipline) with position-specific or all-players comparison.
- **Tactical fit gauge** — Shows how well the player fits each role in your active tactic, with color-coded quality tiers.
- **Position eligibility map** — Visual pitch highlighting which positions the player can play.
- **Metric category browser** — Tabbed view of all 150+ metrics organized into eight categories, showing both raw values and percentiles.

<br/>

### Squad Management

<p align="center">
  <img src="docs/images/demo-squad.png" alt="ValueScout Squad View" />
</p>

One of the defining features of ValueScout is how you integrate your current squad into the analysis, allowing you to see what areas of your squad are the most in need of an upgrade, or let's you see whether that shiny new player is actually a worthwhile upgrade.

- **Squad hub** — Overview with average age, player count, and quick navigation.
- **Squad table** — The full roster with archetype-driven metric columns and color-coded percentiles.
- **Starting XI** — A visual pitch map showing your formation with player assignments. Click any position to see squad players ranked by quality score and assign them with priority levels (1st–4th choice).
- **Lineup optimizer** — One-click optimal XI generation using an algorithm that maximizes archetype fit across all positions, respecting position eligibility and locked slots.
- **Recruitment gap analysis** — Identifies positions where the best available market player outperforms your current starter. Gaps are classified as Critical Need, High Priority, or Recommended, with direct navigation to the scouting view pre-configured for that role.

<br/>

### Tactics Creator

<p align="center">
  <img src="docs/images/demo-tactics.png" alt="ValueScout Tactics Creator" />
</p>

Build and manage your formations on an interactive pitch:

- **Drag-and-drop positioning** with automatic zone snapping to valid position areas.
- **In-possession / out-of-possession phase toggle** — switch between phases with visual movement lines and ghost positions showing where players shift.

<br/>

### Archetype Editor

<p align="center">
  <img src="docs/images/demo-archetype.png" alt="ValueScout Archetype Creator" />
</p>

Archetypes define how players are evaluated for a specific role — each one is a weighted set of metrics. ValueScout ships with built-in archetypes covering all available FM positions and roles, both in-possession and out-of-possession.

Create **custom archetypes** from scratch or by duplicating existing ones. Set metric weights with sliders, choose eligible positions, and assign phases. Custom archetypes propagate immediately to any squad slot using them.

<br/>

### Custom Metrics

<p align="center">
  <img src="docs/images/demo-metrics.png" alt="ValueScout Custom Metrics" />
</p>

Extend the metric library with your own formula-based computed metrics:

- **Formula editor** with `@metric_name` autocomplete — reference any existing metric and combine with arithmetic operators (`+`, `-`, `*`, `/`, parentheses).
- Formulas are evaluated server-side using the `evalexpr` engine, with derived columns added to the player data and percentile-ranked automatically.
- Recalculation auto-triggers on every save or delete, keeping all scores in sync.

<br/>

#### Community Presets

The fantastic [Mustermann FM](https://www.youtube.com/@mustermannfm) has allowed me to incorporate some of the custom metrics from his Youtube videos into the app, giving new users a solid starting point. He's a great Youtuber, go check out his work on Youtube and Patreon!

<br/>

### 100% Offline

All data stays on your machine. No external servers, no accounts, no telemetry. Configuration, archetypes, tactics, and lineups are persisted as JSON in the app data directory. Player data is held in-memory using Apache Arrow columnar format for high-performance analysis. The only online-connectivity is a check for new updates to the software, which only runs when the user asks it to.

<br/>

---

<br/>

## Tech Stack

<br/>

### Frontend

<div align="center">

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

</div>

<br/>

### Backend (Tauri / Rust)

<div align="center">

| Technology | Purpose |
|---|---|
| [Tauri v2](https://tauri.app) | Desktop app runtime |
| [Apache Arrow](https://arrow.apache.org) | Columnar in-memory data format for player records |
| [evalexpr](https://crates.io/crates/evalexpr) | Custom metric formula evaluation |
| [csv](https://crates.io/crates/csv) | FM CSV file parsing |

</div>

<br/>

### Tooling

<div align="center">

| Tool | Purpose |
|---|---|
| [Biome](https://biomejs.dev) via [ultracite](https://github.com/haydenbleasel/ultracite) | Linting & formatting |
| [Husky](https://typicode.github.io/husky) + [lint-staged](https://github.com/lint-staged/lint-staged) | Pre-commit hooks |
| [bun](https://bun.sh) | Package manager |

</div>

<br/>

---

<br/>

## Getting Started

<br/>

### Prerequisites

1. Install the [Tauri v2 prerequisites](https://v2.tauri.app/start/prerequisites/) for your platform (Rust toolchain, system dependencies).
2. Install [bun](https://bun.sh).

<br/>

### Install & Run

```bash
bun install
bun run tauri dev
```

This starts the Vite dev server and the Tauri window. The first build compiles the Rust backend, which may take a minute — subsequent starts are fast.

<br/>

### Build for Production

```bash
bun run tauri build
```

<br/>

---

<br/>

## Project Structure

<br/>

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

<br/>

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

<br/>

---

<br/>

## Development

<br/>

<div align="center">

| Command | Description |
|---|---|
| `bun run dev` | Start Vite dev server (frontend only) |
| `bun run tauri dev` | Start full app with hot reload |
| `bun run build` | Build frontend for production |
| `bun run tauri build` | Build standalone desktop app |
| `bun run check` | Check linting & formatting |
| `bun run fix` | Auto-fix linting & formatting issues |
| `bun run typecheck` | Run TypeScript type checking |

</div>

<br/>

Pre-commit hooks run `ultracite fix` on staged files automatically via Husky + lint-staged.
