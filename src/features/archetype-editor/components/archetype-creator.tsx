import {
  ArchetypeForm,
  ArchetypeList,
  ConfirmOverwriteDialog,
  MetricPickerModal,
} from "@/features/archetype-editor";
import { useArchetypeEditor } from "../hooks/use-archetype-editor";

export function ArchetypeCreator() {
  const {
    archetypes,
    availableMetrics,
    loading,
    form,
    setForm,
    editingId,
    editingProvenance,
    saving,
    error,
    modalOpen,
    setModalOpen,
    confirmOpen,
    setConfirmOpen,
    handleSelect,
    handleNew,
    handleDuplicate,
    handleAddMetrics,
    doSave,
    handleSave,
    handleDelete,
    handleRestorePresets,
  } = useArchetypeEditor();

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-[#849585] text-sm">Loading...</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-[#242928] border-b px-8 py-5">
        <h1 className="font-semibold text-[#E1E3E1] text-lg">
          Archetype Creator
        </h1>
        <p className="mt-1 text-[#849585] text-xs">
          Create and manage custom player archetypes for scouting
        </p>
      </div>

      <div className="flex min-h-0 flex-1">
        <aside className="w-[22rem] shrink-0 border-[#242928] border-r p-4">
          <ArchetypeList
            activeKey={editingId}
            archetypes={archetypes}
            onNew={handleNew}
            onRestorePresets={handleRestorePresets}
            onSelect={handleSelect}
          />
        </aside>

        <main className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 px-4 py-3 text-[#FF4D4D] text-sm">
              {error}
            </div>
          )}
          <ArchetypeForm
            editingId={editingId}
            editingProvenance={editingProvenance}
            form={form}
            onAddMetric={() => setModalOpen(true)}
            onChange={setForm}
            onDelete={handleDelete}
            onDuplicate={handleDuplicate}
            onSave={handleSave}
            saving={saving}
            totalWeight={form.metrics.reduce((s, m) => s + m.weight, 0)}
          />
        </main>
      </div>

      <ConfirmOverwriteDialog
        archetypeName={form.name}
        onClose={() => setConfirmOpen(false)}
        onConfirm={doSave}
        open={confirmOpen}
      />

      <MetricPickerModal
        allMetrics={availableMetrics}
        onAdd={handleAddMetrics}
        onClose={() => setModalOpen(false)}
        open={modalOpen}
        selectedMetrics={form.metrics.map((m) => m.metric_name)}
      />
    </div>
  );
}
