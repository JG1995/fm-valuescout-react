# Position Groups → Per-Archetype Position Eligibility: Implementation Plan

## Summary

Replace the `position_group` concept with per-archetype `eligible_positions`. Each archetype declares which of the 14 normalized position tokens it applies to. Default archetypes: 1 position each (with 3 Winger archetypes expanded to 4). Custom archetypes: any subset.

Additionally: decouple scouting view phases so IP and OP can select independent positions. Add an AND/OR toggle controlling whether player filtering uses union or intersection logic.

**Files affected:** ~22 | **Estimated effort:** 4–6 hours | **Breaking changes:** IPC signatures, `ArchetypeKey` type, 3 default archetypes merged

---

## Pre-Implementation Decisions (Resolved)

1. **Name collisions:** "Winger", "Playmaking Winger", "Inside Winger" exist in both Winger and Wide Midfielder groups. Canonical versions are the Winger-group ones. Wide Midfielder duplicates deleted. Canonical positions expanded to `["AM_L", "AM_R", "M_L", "M_R"]`.
2. **ArchetypeKey:** Changes from `(name, phase, position_group)` to `(name, phase)`. Name collisions within same phase are now illegal.
3. **Backward compatibility:** `position_group` field in old `custom_archetypes.json` is silently ignored by serde (no `deny_unknown_fields`). No migration code needed.
4. **AND/OR toggle:** New `require_all_positions: bool` parameter on `get_dual_role_scores`. Defaults to `false` (OR/union).
5. **No percentile pool guard:** Percentiles always computed from displayed players. No fallback.

---

## Normalized Position Tokens (14 total)

As produced by `parse_positions()` and matched by `build_position_mask()`:

```
GK
D_R   D_C   D_L   WB_R   WB_L
DM
M_C   M_L   M_R
AM_C  AM_L  AM_R
ST
```

---

## Implementation Order

All steps listed in dependency order. Each step should compile and pass tests before moving to the next.

---

### Step 1: Default Archetype JSON Files (Backend)

**Files:** `src-tauri/archetypes/*.json` (all 10)

#### 1a. Remove `position_group` from every entry

Every archetype entry in all 10 JSON files has a `"position_group": "..."` line. Delete that line from every entry. This is ~85 entries total.

#### 1b. Expand 3 Winger-group archetypes in `wingers.json`

Change the `positions` array for these three archetypes:

| Archetype name | Old | New |
|---|---|---|
| Winger (IP, line ~6) | `["AM_L", "AM_R"]` | `["AM_L", "AM_R", "M_L", "M_R"]` |
| Playmaking Winger (IP, line ~20) | `["AM_L", "AM_R"]` | `["AM_L", "AM_R", "M_L", "M_R"]` |
| Inside Winger (IP, line ~62) | `["AM_L", "AM_R"]` | `["AM_L", "AM_R", "M_L", "M_R"]` |

#### 1c. Delete 3 duplicate entries from `wide-midfielders.json`

Remove the entries named "Winger" (IP), "Playmaking Winger" (IP), and "Inside Winger" (IP). After deletion, `wide-midfielders.json` should have 4 entries: "Wide Midfielder" (IP), "Wide Midfielder" (OP), "Tracking Wide Midfielder" (OP), "Wide Outlet Wide Midfielder" (OP).

**Verify:** `cargo test` — all tests that don't reference `position_group` in Rust code should still pass (parser tests, ingest tests, percentile tests). Scoring tests will fail because `Archetype` struct hasn't been updated yet — that's fine, we fix them in Step 2.

---

### Step 2: Rust Data Model (Backend)

#### 2a. `src-tauri/src/archetype_loader.rs` — Remove `position_group` from struct

```rust
// Before:
pub struct Archetype {
    pub name: String,
    pub position_group: String,   // ← DELETE THIS LINE
    pub phase: String,
    pub positions: Vec<String>,
    #[serde(skip)]
    pub tags: Vec<String>,
    pub metrics: Vec<MetricWeight>,
    #[serde(default)]
    pub is_custom: bool,
}
```

**Note:** No `deny_unknown_fields` attribute on the struct, so serde will silently ignore `position_group` in old JSON data. Existing `custom_archetypes.json` files on disk will deserialize correctly — the extra field is simply dropped.

#### 2b. `src-tauri/src/state.rs` — Change ArchetypeKey

```rust
// Before:
pub type ArchetypeKey = (String, String, String); // (name, phase, position_group)

// After:
pub type ArchetypeKey = (String, String); // (name, phase)
```

Update the doc comment on lines 8-11 to remove the mention of position_group.

#### 2c. `src-tauri/src/scoring.rs` — Update key construction

**Line 32:** No change needed — `archetypes.iter().filter(|a| !a.is_custom)` stays.

**Lines 61-65:** Change key construction from 3-tuple to 2-tuple:
```rust
// Before:
let key: ArchetypeKey = (
    archetype.name.clone(),
    archetype.phase.clone(),
    archetype.position_group.clone(),
);

// After:
let key: ArchetypeKey = (
    archetype.name.clone(),
    archetype.phase.clone(),
);
```

**Line 71 (`get_role_scores` command):** This is in `commands/scores.rs`, not `scoring.rs` — handled in Step 4.

**Build check:** `cargo build` — expect compilation errors in `commands/scores.rs`, `commands/archetypes.rs`, and `custom_archetypes.rs`. Fix them in Steps 3-5.

---

### Step 3: Command Handlers (Backend)

#### 3a. `src-tauri/src/commands/scores.rs` — `get_role_scores`

**Function signature (lines 13-19):** Remove `position_group: String` parameter.

**Archetype lookup (lines 38-46):** Remove `&& a.position_group == position_group` from the `.find()` closure:
```rust
// Before:
.find(|a| {
    a.name == archetype && a.phase == phase && a.position_group == position_group
})

// After:
.find(|a| {
    a.name == archetype && a.phase == phase
})
```

**Error message (lines 43-45):** Remove `{position_group}` from the format string.

**Key lookup (line 71):** Change from 3-tuple to 2-tuple:
```rust
// Before:
data.archetype_scores
    .get(&(archetype.clone(), phase.clone(), position_group.clone()))

// After:
data.archetype_scores
    .get(&(archetype.clone(), phase.clone()))
```

**Error message (lines 73-75):** Same — remove `{position_group}`.

#### 3b. `src-tauri/src/commands/scores.rs` — `get_dual_role_scores`

**Function signature (lines 85-96):**
- Remove `ip_position_group: Option<String>`
- Remove `op_position_group: Option<String>`
- Add `require_all_positions: bool`

**Filtering (line 109):** Replace the single `filter_by_positions` call with a conditional:
```rust
let filtered = if require_all_positions {
    filter_by_all_positions(&data.raw, &positions)
} else {
    filter_by_positions(&data.raw, &positions)
};
```

**IP archetype lookup (lines 135-142):** Change tuple pattern from 3-element to 2-element:
```rust
// Before:
(Some(name), Some(phase), Some(group)) => arch_guard
    .iter()
    .find(|a| a.name == *name && a.phase == *phase && a.position_group == *group)

// After:
(Some(name), Some(phase)) => arch_guard
    .iter()
    .find(|a| a.name == *name && a.phase == *phase)
```

**OP archetype lookup (lines 144-151):** Same change.

**Imports:** Add at top of file:
```rust
use crate::percentile::filter_by_all_positions;
```

#### 3c. `src-tauri/src/commands/archetypes.rs` — `save_custom_archetype`

**Lines 88-92 (retain/dedup closure):** Remove `&& a.position_group == archetype.position_group`:
```rust
// Before:
arch_guard.retain(|a| {
    !(a.is_custom
        && a.name == archetype.name
        && a.phase == archetype.phase
        && a.position_group == archetype.position_group)
});

// After:
arch_guard.retain(|a| {
    !(a.is_custom
        && a.name == archetype.name
        && a.phase == archetype.phase)
});
```

#### 3d. `src-tauri/src/commands/archetypes.rs` — `delete_custom_archetype`

**Function signature (lines 124-129):** Remove `position_group: String` parameter.

**Lines 139-141 (retain closure):** Same change as 3c — remove `&& a.position_group == position_group`.

**Lines 147-149 (error message):** Remove `{position_group}` from format string.

---

### Step 4: Percentile AND-Filter (Backend)

#### 4a. `src-tauri/src/percentile.rs` — Add `filter_by_all_positions`

Insert after line 148 (after the closing `}` of `filter_by_positions`):

```rust
/// Filter to rows whose positions_list contains ALL of the given position
/// tokens. Uses AND-logic across positions (unlike filter_by_positions which
/// uses OR-logic).
pub fn filter_by_all_positions(batch: &RecordBatch, positions: &[String]) -> RecordBatch {
    if positions.is_empty() {
        return batch.clone();
    }
    let mut mask: Option<BooleanArray> = None;
    for pos in positions {
        let pos_mask = build_position_mask(batch, pos);
        mask = match mask {
            Some(existing) => {
                let mut builder = BooleanBuilder::with_capacity(batch.num_rows());
                for i in 0..batch.num_rows() {
                    builder.append_value(existing.value(i) && pos_mask.value(i));
                }
                Some(builder.finish())
            }
            None => Some(pos_mask),
        };
    }
    let final_mask = mask.unwrap_or_else(|| {
        let mut b = BooleanBuilder::with_capacity(batch.num_rows());
        for _ in 0..batch.num_rows() {
            b.append_value(false);
        }
        b.finish()
    });
    filter_record_batch(batch, &final_mask).expect("filter_by_all_positions should succeed")
}
```

**Verify:** `cargo build` — should compile clean now.

---

### Step 5: Custom Archetypes Persistence (Backend)

#### 5a. `src-tauri/src/custom_archetypes.rs` — Update tests

**Line 70 (test struct in `test_mark_custom_on_load`):**
Remove `position_group: "Striker".into(),`

**Line 93 (test struct in `test_save_and_load_roundtrip`):**
Remove `position_group: "Striker".into(),`

**Note:** The loader at line 27 uses `serde_json::from_str(&json).unwrap_or_default()`, so old files with `position_group` still parse (serde ignores unknown fields). New files simply won't have the field.

**Verify:** `cargo test` — all tests in this module should pass.

---

### Step 6: Fix Scoring Tests (Backend)

#### 6a. `src-tauri/src/scoring.rs` — Update `find_archetype` helper

**Lines 177-189:** Remove `position_group` parameter and the filter condition:
```rust
// Before:
fn find_archetype<'a>(
    archetypes: &'a [Archetype],
    name: &str,
    phase: &str,
    position_group: &str,
) -> &'a Archetype {
    archetypes
        .iter()
        .find(|a| a.name == name && a.phase == phase && a.position_group == position_group)
        .unwrap_or_else(|| {
            panic!("archetype '{name}' ({phase}, {position_group}) not found")
        })
}

// After:
fn find_archetype<'a>(
    archetypes: &'a [Archetype],
    name: &str,
    phase: &str,
) -> &'a Archetype {
    archetypes
        .iter()
        .find(|a| a.name == name && a.phase == phase)
        .unwrap_or_else(|| {
            panic!("archetype '{name}' ({phase}) not found")
        })
}
```

#### 6b. Update all 5 call sites of `find_archetype`

Lines 316, 339, 365 (and two others in test functions) — remove the `position_group` argument. Examples:
```rust
// Line 316 — Before:
let gk = find_archetype(&archetypes, "Traditional Goalkeeper", "In-Possession", "Goalkeeper");
// After:
let gk = find_archetype(&archetypes, "Traditional Goalkeeper", "In-Possession");

// Line 339 — Before:
let centre_forward = find_archetype(&archetypes, "Centre Forward", "In-Possession", "Striker");
// After:
let centre_forward = find_archetype(&archetypes, "Centre Forward", "In-Possession");

// Line 365 — Before:
let traditional_gk = find_archetype(&archetypes, "Traditional Goalkeeper", "Out-of-Possession", "Goalkeeper");
// After:
let traditional_gk = find_archetype(&archetypes, "Traditional Goalkeeper", "Out-of-Possession");
```

#### 6c. Replace `test_duplicate_names_produce_separate_entries` (line 419)

This test validated that "Winger" existed separately in "Winger" and "Wide Midfielder" groups. After merging, there are no duplicates. Replace it with a verification that the merged "Winger" has the correct expanded positions:

```rust
/// After merging Winger-group and Wide-Midfielder-group "Winger"
/// archetypes, verify the canonical version has all four winger positions.
#[test]
fn test_merged_winger_has_expanded_positions() {
    let archetypes = load_default_archetypes();
    let winger = find_archetype(&archetypes, "Winger", "In-Possession");

    let mut expected = vec!["AM_L", "AM_R", "M_L", "M_R"];
    expected.sort();
    let mut actual = winger.positions.clone();
    actual.sort();
    assert_eq!(actual, expected,
        "Merged Winger should be eligible for all four winger positions");
}
```

#### 6d. Update manual `ArchetypeKey` constructions in tests

Lines 427-435 construct 3-tuples manually. Change to 2-tuples:
```rust
// Before:
let winger_winger = map.get(&(
    "Winger".to_string(),
    "In-Possession".to_string(),
    "Winger".to_string(),
));
let winger_wide_mid = map.get(&(
    "Winger".to_string(),
    "In-Possession".to_string(),
    "Wide Midfielder".to_string(),
));

// After: Only one "Winger" entry exists now
let winger_entry = map.get(&(
    "Winger".to_string(),
    "In-Possession".to_string(),
));
assert!(winger_entry.is_some(), "Winger (In-Possession) should exist");
assert_ne!(winger_entry.unwrap().num_rows(), 0);
```

**Verify:** `cargo test` — ALL backend tests must pass before proceeding to frontend.

---

### Step 7: Frontend Types & Bridge (TypeScript)

#### 7a. `src/lib/types.ts` — Remove `position_group` from Archetype

```typescript
export interface Archetype {
  is_custom: boolean;
  metrics: ArchetypeMetric[];
  name: string;
  phase: string;
  // position_group: string;   ← DELETE
  positions: string[];
}
```

#### 7b. `src/lib/tauri.ts` — Update function signatures

**`getRoleScores` (lines 9-23):**
```typescript
export function getRoleScores(params: {
  positions: string[];
  archetype: string;
  phase: string;
  // positionGroup: string;   ← DELETE
  comparisonPool: string;
}): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>("get_role_scores", {
    positions: params.positions,
    archetype: params.archetype,
    phase: params.phase,
    // positionGroup: params.positionGroup,   ← DELETE
    comparisonPool: params.comparisonPool,
  });
}
```

**`getDualRoleScores` (lines 25-45):**
```typescript
export function getDualRoleScores(params: {
  positions: string[];
  comparisonPool: string;
  requireAllPositions: boolean;   // ← ADD
  ipArchetype?: string;
  ipPhase?: string;
  // ipPositionGroup?: string;   ← DELETE
  opArchetype?: string;
  opPhase?: string;
  // opPositionGroup?: string;   ← DELETE
}): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>("get_dual_role_scores", {
    positions: params.positions,
    comparisonPool: params.comparisonPool,
    requireAllPositions: params.requireAllPositions,   // ← ADD
    ipArchetype: params.ipArchetype ?? null,
    ipPhase: params.ipPhase ?? null,
    // ipPositionGroup: params.ipPositionGroup ?? null,   ← DELETE
    opArchetype: params.opArchetype ?? null,
    opPhase: params.opPhase ?? null,
    // opPositionGroup: params.opPositionGroup ?? null,   ← DELETE
  });
}
```

**`deleteCustomArchetype` (lines 55-64):**
```typescript
export function deleteCustomArchetype(
  name: string,
  phase: string,
  // positionGroup: string   ← DELETE
): Promise<void> {
  return invoke("delete_custom_archetype", {
    name,
    phase,
    // positionGroup,   ← DELETE
  });
}
```

#### 7c. `src/features/scouting-view/types/index.ts` — Update ArchetypeOption

```typescript
export interface ArchetypeOption {
  label: string;
  metrics: Archetype["metrics"];
  name: Archetype["name"];
  phase: Archetype["phase"];
  // position_group: Archetype["position_group"];   ← DELETE
  positions: Archetype["positions"];
}
```

#### 7d. `src/features/archetype-editor/types/index.ts` — Update BuilderFormData

```typescript
export interface BuilderFormData {
  metrics: { metric_name: string; weight: number }[];
  name: string;
  phase: BuilderPhase | "";
  // positionGroup: string;   ← DELETE
  positions: string[];   // ← ADD — eligible position tokens
}
```

**Verify:** `npx tsc --noEmit` — expect errors in hooks and components. Fix them in Steps 8-10.

---

### Step 8: Frontend Hooks (TypeScript)

#### 8a. `src/features/scouting-view/hooks/use-archetypes.ts`

**Remove:**
- `POSITION_GROUP_ORDER` constant (lines 6-17)
- `selectedGroup` state (line 25)
- `handleGroupChange` function (lines 102-105)
- `positionGroups` memo (lines 47-63)
- The `selectedGroup` filter in `ipOptions` and `opOptions` (lines 68-100)

**Rewrite `ipOptions`:**
```typescript
const ipOptions = useMemo(
  () =>
    archetypes
      .filter((a) => a.phase === "In-Possession")
      .map((a) => ({
        name: a.name,
        phase: a.phase,
        positions: a.positions,
        metrics: a.metrics,
        label: a.name,
      })),
  [archetypes]
);
```

**Rewrite `opOptions`:**
```typescript
const opOptions = useMemo(
  () =>
    archetypes
      .filter((a) => a.phase === "Out-of-Possession")
      .map((a) => ({
        name: a.name,
        phase: a.phase,
        positions: a.positions,
        metrics: a.metrics,
        label: a.name,
      })),
  [archetypes]
);
```

**Update return value:** Remove `positionGroups`, `selectedGroup`, `handleGroupChange`.

#### 8b. `src/features/scouting-view/hooks/use-dual-role-scores.ts`

**Add `requireAllPositions` to the hook's input:**
```typescript
export function useDualRoleScores({
  selectedIP,
  selectedOP,
  comparisonPool,
  requireAllPositions,   // ← ADD
}: {
  selectedIP: ArchetypeOption | null;
  selectedOP: ArchetypeOption | null;
  comparisonPool: string;
  requireAllPositions: boolean;   // ← ADD
})
```

**Fix positions logic (line 39):**
```typescript
// Before (BUG: IP takes priority, OP positions ignored):
const positions = (ip ?? op)?.positions ?? [];

// After (union of both, deduplicated):
const ipPositions = ip?.positions ?? [];
const opPositions = op?.positions ?? [];
const positions = [...new Set([...ipPositions, ...opPositions])];
```

**Update the `getDualRoleScores` call:**
```typescript
const buffer = await getDualRoleScores({
  positions,
  comparisonPool,
  requireAllPositions,       // ← ADD
  ipArchetype: ip?.name,
  ipPhase: ip?.phase,
  // ipPositionGroup removed
  opArchetype: op?.name,
  opPhase: op?.phase,
  // opPositionGroup removed
});
```

**Add `requireAllPositions` to the `useEffect` dependency array** (line 80).

---

### Step 9: Frontend Components (TypeScript/TSX)

#### 9a. `src/features/scouting-view/components/archetype-selector.tsx`

**Props changes:**
- Remove: `positionGroups`, `selectedGroup`, `onGroupChange`
- Add: `requireAllPositions: boolean`, `onRequireAllPositionsToggle: () => void`
- Update `disabled` logic on IP/OP selects: was `!selectedGroup || ipOptions.length === 0` → just `ipOptions.length === 0`

**Remove:** The entire "Position Group" `<select>` block (lines 42-64).

**Add new toggle** after the existing "Compare vs" block (after line 178):
```tsx
<div className="flex flex-col gap-1">
  <span className="font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest">
    Eligibility
  </span>
  <button
    aria-checked={requireAllPositions}
    className="relative h-7 w-44 rounded-full bg-[#1A1F1E] ring-1 ring-[#242928]"
    disabled={disabled}
    onClick={onRequireAllPositionsToggle}
    role="switch"
    type="button"
  >
    <span
      className={`absolute top-1 h-5 w-20 rounded-full bg-[#00FF88] transition-all duration-200 ${
        requireAllPositions
          ? "left-[calc(100%-84px)]"
          : "left-1"
      }`}
    />
    <span className="absolute inset-0 flex items-center justify-between px-3 font-semibold text-[11px] uppercase tracking-wide">
      <span className={!requireAllPositions ? "text-black" : "text-[#849585]"}>
        Any
      </span>
      <span className={requireAllPositions ? "text-black" : "text-[#849585]"}>
        All
      </span>
    </span>
  </button>
</div>
```

**Update `ArchetypeSelectorProps` interface** to match the new props.

#### 9b. `src/features/archetype-editor/components/archetype-form.tsx`

**Remove:** Lines 120-142 (the Position Group `<select>` block).

**Add position checkbox grid** where the group dropdown was:

```tsx
const ALL_POSITIONS = [
  "GK",
  "D_R", "D_C", "D_L", "WB_R", "WB_L",
  "DM",
  "M_C", "M_L", "M_R",
  "AM_C", "AM_L", "AM_R",
  "ST",
] as const;

// Inside the JSX, replace the removed group <select> with:
<div>
  <span className="mb-1.5 block font-bold text-[#849585] text-[11px] uppercase tracking-widest">
    Eligible Positions
    {form.positions.length > 0 && (
      <span className="ml-2 font-normal text-[#849585]/60">
        ({form.positions.length})
      </span>
    )}
  </span>
  <div className="grid grid-cols-4 gap-1">
    {ALL_POSITIONS.map((pos) => {
      const checked = form.positions.includes(pos);
      return (
        <label
          key={pos}
          className={`flex cursor-pointer items-center gap-1.5 rounded px-2 py-1.5 text-xs transition-colors ${
            checked
              ? "bg-[#00FF88]/10 text-[#00FF88]"
              : "text-[#849585] hover:text-[#E1E3E1]"
          }`}
        >
          <input
            checked={checked}
            className="accent-[#00FF88]"
            onChange={(e) => {
              if (e.target.checked) {
                update("positions", [...form.positions, pos]);
              } else {
                update("positions", form.positions.filter((p) => p !== pos));
              }
            }}
            type="checkbox"
          />
          {pos.replace("_", " ")}
        </label>
      );
    })}
  </div>
</div>
```

**Update `canSave` logic (line 48):** Replace `hasGroup` check with `form.positions.length > 0`:
```typescript
const hasPositions = form.positions.length > 0;
const canSave = hasName && hasPhase && hasPositions && hasMetrics && !saving;
```

**Update form reset handler** (lines 206-216): Set `positions: []` instead of `positionGroup: ""`.

#### 9c. `src/features/archetype-editor/components/archetype-list.tsx`

**`makeKey` function (line 11-13):**
```typescript
function makeKey(a: Archetype): string {
  return `${a.name}::${a.phase}`;
}
```

**Display line (line 57):** Replace `{a.position_group}` with `{a.positions.join(", ")}`:
```typescript
{a.phase} &middot; {a.positions.join(", ")}
```

---

### Step 10: Parent Components — Wiring (TypeScript/TSX)

#### 10a. The scouting view page (wherever ArchetypeSelector + useDualRoleScores are rendered)

Add state for the AND/OR toggle:
```typescript
const [requireAllPositions, setRequireAllPositions] = useState(false);
```

Pass to `ArchetypeSelector`:
```tsx
<ArchetypeSelector
  // ... existing props
  // Remove: positionGroups, selectedGroup, onGroupChange
  requireAllPositions={requireAllPositions}
  onRequireAllPositionsToggle={() => setRequireAllPositions((v) => !v)}
  // Update disabled: was dependent on selectedGroup, now just on data readiness
/>
```

Pass to `useDualRoleScores`:
```typescript
const { playerData, loading, error, fetchStatus } = useDualRoleScores({
  selectedIP,
  selectedOP,
  comparisonPool,
  requireAllPositions,   // ← NEW
});
```

#### 10b. The archetype editor page (wherever ArchetypeForm is rendered)

When creating an `Archetype` object to save:
```typescript
const archetype: Archetype = {
  name: form.name,
  phase: form.phase as string,
  positions: form.positions,
  metrics: form.metrics,
  is_custom: true,
  // No position_group
};
await saveCustomArchetype(archetype);
```

When loading an existing archetype into the form:
```typescript
onChange({
  name: a.name,
  phase: a.phase,
  positions: a.positions,
  metrics: a.metrics,
});
```

---

### Step 11: TypeScript Type Check

```bash
npx tsc --noEmit
```

Fix any remaining TypeScript errors. There should be none if Steps 7-10 were done correctly.

---

### Step 12: Rust Test Suite

```bash
cd src-tauri && cargo test
```

All tests must pass. Pay special attention to:
- `scoring::tests::test_merged_winger_has_expanded_positions` — the new test
- `scoring::tests::test_compute_all_archetype_scores_keys` — verifies all archetypes produce scores
- `custom_archetypes::tests::test_save_and_load_roundtrip` — roundtrip without position_group
- `percentile::tests::*` — unaffected but worth running

---

### Step 13: Integration Smoke Test

1. **Launch the app:** `bun run tauri dev`
2. **Import CSV:** Verify the import completes and shows player count
3. **Scouting view — basic:**
   - Select an IP archetype (e.g., "Box-to-Box Midfielder" from Defensive Midfielder group)
   - Select an OP archetype (e.g., "Pressing Central Midfielder" from Central Midfielder group)
   - Verify blended scores appear in the table
4. **Scouting view — AND/OR toggle:**
   - With both IP and OP archetypes selected, note the player count
   - Toggle to "All" (AND) — player count should decrease (or equal if small pool)
   - Toggle back to "Any" (OR) — player count should restore
5. **Scouting view — cross-position:**
   - Select IP archetype with only DM positions
   - Select OP archetype with only M_C positions
   - "Any" mode: should show players who can play DM OR M_C
   - "All" mode: should show only players who can play BOTH DM AND M_C
6. **Archetype editor — create:**
   - Click "New Archetype"
   - Fill name, select phase, pick multiple positions
   - Add metrics, save
   - Verify it appears in the scouting view dropdowns
7. **Archetype editor — delete:**
   - Delete a custom archetype
   - Verify it disappears from dropdowns
8. **Archetype editor — edit:**
   - Edit an existing custom archetype, change positions
   - Save, verify changes reflected in dropdown

---

## Rollback Plan

If something goes catastrophically wrong:

1. `git stash` or revert the branch
2. The only persistent data at risk is `custom_archetypes.json` in the user's app data dir. Old files with `position_group` are silently ignored on read, and the field is dropped on next save. No data loss.
3. Re-import CSV to regenerate precomputed scores with the old `ArchetypeKey`.

---

## Files Changed: Complete Inventory

| # | File | Change Type |
|---|---|---|
| 1 | `src-tauri/archetypes/goalkeepers.json` | Remove `position_group` from 6 entries |
| 2 | `src-tauri/archetypes/central-defenders.json` | Remove `position_group` from 12 entries |
| 3 | `src-tauri/archetypes/full-backs.json` | Remove `position_group` from 8 entries |
| 4 | `src-tauri/archetypes/wing-backs.json` | Remove `position_group` from 7 entries |
| 5 | `src-tauri/archetypes/defensive-mid.json` | Remove `position_group` from 10 entries |
| 6 | `src-tauri/archetypes/central-midfielders.json` | Remove `position_group` from 10 entries |
| 7 | `src-tauri/archetypes/attacking-midfielders.json` | Remove `position_group` from 9 entries |
| 8 | `src-tauri/archetypes/wingers.json` | Remove `position_group` from 9 entries; expand 3 positions arrays |
| 9 | `src-tauri/archetypes/wide-midfielders.json` | Remove `position_group` from 4 entries; delete 3 duplicate entries |
| 10 | `src-tauri/archetypes/strikers.json` | Remove `position_group` from 10 entries |
| 11 | `src-tauri/src/archetype_loader.rs` | Remove `position_group` from struct |
| 12 | `src-tauri/src/state.rs` | Change `ArchetypeKey` to 2-tuple |
| 13 | `src-tauri/src/scoring.rs` | Update key construction; update tests |
| 14 | `src-tauri/src/percentile.rs` | Add `filter_by_all_positions` |
| 15 | `src-tauri/src/commands/scores.rs` | Update both command signatures and lookups |
| 16 | `src-tauri/src/commands/archetypes.rs` | Update save/delete logic |
| 17 | `src-tauri/src/custom_archetypes.rs` | Update test structs |
| 18 | `src/lib/types.ts` | Remove `position_group` from Archetype |
| 19 | `src/lib/tauri.ts` | Update 3 function signatures |
| 20 | `src/features/scouting-view/types/index.ts` | Remove `position_group` from ArchetypeOption |
| 21 | `src/features/archetype-editor/types/index.ts` | Replace `positionGroup` with `positions` |
| 22 | `src/features/scouting-view/hooks/use-archetypes.ts` | Remove group filtering logic |
| 23 | `src/features/scouting-view/hooks/use-dual-role-scores.ts` | Fix positions union; add AND/OR param |
| 24 | `src/features/scouting-view/components/archetype-selector.tsx` | Remove group dropdown; add eligibility toggle |
| 25 | `src/features/archetype-editor/components/archetype-form.tsx` | Replace group select with position checkboxes |
| 26 | `src/features/archetype-editor/components/archetype-list.tsx` | Update key and display |
| 27 | Parent component(s) rendering scouting view | Wire new props |
| 28 | Parent component(s) rendering archetype editor | Wire position array on save/load |
