import { Save } from "lucide-react";
import { useTacticsEditor } from "../hooks/use-tactics-editor";
import { ArchetypePanel } from "./archetype-panel";
import { PitchCanvas } from "./pitch-canvas";
import { TacticsList } from "./tactics-list";

export function TacticsCreatorPage() {
  const {
    tactics,
    loading,
    editingTactic,
    isDirty,
    selectedNode,
    nodeArchetypes,
    archetypeWarning,
    activePhase,
    createNew,
    selectTactic,
    saveTactic,
    deleteTactic,
    renameTactic,
    duplicateTactic,
    addNode,
    updateNodePosition,
    removeNode,
    selectNode,
    assignArchetype,
    togglePhase,
  } = useTacticsEditor();

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-[#242928] border-b bg-[#0B0E0D]/80 px-6 py-3 backdrop-blur-md">
        <h2 className="font-semibold text-[#849585] text-[24px] leading-tight tracking-tight">
          Tactical Strategy Creator
        </h2>
        <div className="flex items-center gap-2">
          {editingTactic && (
            <input
              className="w-48 rounded border border-[#242928] bg-[#1A1F1E] px-3 py-1.5 text-[#E1E3E1] text-[14px] placeholder-[#849585] outline-none focus:border-[#00FF88]"
              onChange={(e) => renameTactic(e.target.value)}
              placeholder="Tactic name..."
              type="text"
              value={editingTactic.name}
            />
          )}
          <button
            className="flex items-center gap-2 rounded bg-[#00FF88] px-4 py-2 font-bold text-[11px] text-black uppercase tracking-widest transition-opacity hover:opacity-90 disabled:opacity-40"
            disabled={!(isDirty && editingTactic)}
            onClick={saveTactic}
            type="button"
          >
            <Save size={14} />
            Save Tactic
          </button>
        </div>
      </header>

      <div className="flex flex-1 gap-4 overflow-hidden p-4">
        <TacticsList
          activeTacticId={editingTactic?.id ?? null}
          loading={loading}
          onCreateNew={createNew}
          onDelete={deleteTactic}
          onDuplicate={duplicateTactic}
          onSelect={selectTactic}
          tactics={tactics}
        />

        <PitchCanvas
          activePhase={activePhase}
          archetypeWarning={archetypeWarning}
          nodes={editingTactic?.nodes ?? []}
          onAddNode={addNode}
          onDeleteNode={removeNode}
          onPhaseChange={togglePhase}
          onPositionChange={updateNodePosition}
          onSelectNode={selectNode}
          selectedNodeId={selectedNode?.id ?? null}
        />

        <ArchetypePanel
          activePhase={activePhase}
          archetypes={nodeArchetypes}
          onAssign={assignArchetype}
          selectedNode={selectedNode}
          warning={archetypeWarning}
        />
      </div>
    </div>
  );
}
