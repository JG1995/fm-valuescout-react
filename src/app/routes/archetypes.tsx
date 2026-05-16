import { useEffect, useRef, useState } from "react";
import {
  ArchetypeForm,
  ArchetypeList,
  ConfirmOverwriteDialog,
  MetricPickerModal,
} from "@/features/archetype-editor";
import type { BuilderFormData } from "@/features/archetype-editor/types";
import {
  deleteArchetype,
  getArchetypes,
  getAvailableMetrics,
  recomputeDerived,
  restorePresetArchetypes,
  saveCustomArchetype,
} from "@/lib/tauri";
import type { Archetype, ArchetypeProvenance } from "@/lib/types";

function makeKey(a: Archetype): string {
  return `${a.name}::${a.phase}`;
}

const EMPTY_FORM: BuilderFormData = {
  name: "",
  phase: "",
  positions: [],
  metrics: [],
};

export function ArchetypesPage() {
  const [archetypes, setArchetypes] = useState<Archetype[]>([]);
  const [availableMetrics, setAvailableMetrics] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<BuilderFormData>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingProvenance, setEditingProvenance] =
    useState<ArchetypeProvenance | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const fetchedRef = useRef(false);

  useEffect(() => {
    if (fetchedRef.current) {
      return;
    }
    fetchedRef.current = true;
    Promise.all([getArchetypes(), getAvailableMetrics()])
      .then(([archs, metrics]) => {
        setArchetypes(archs);
        setAvailableMetrics(metrics);
      })
      .catch((err) => setError(String(err)))
      .finally(() => setLoading(false));
  }, []);

  function handleSelect(arch: Archetype) {
    setForm({
      name: arch.name,
      phase: arch.phase as BuilderFormData["phase"],
      positions: arch.positions,
      metrics: arch.metrics.map((m) => ({
        metric_name: m.metric_name,
        weight: m.weight,
      })),
    });
    setEditingId(makeKey(arch));
    setEditingProvenance(arch.provenance);
  }

  function handleNew() {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setEditingProvenance(null);
    setError("");
  }

  function handleDuplicate() {
    setEditingId(null);
    setEditingProvenance(null);
  }

  function handleAddMetrics(metricNames: string[]) {
    setForm((prev) => ({
      ...prev,
      metrics: [
        ...prev.metrics,
        ...metricNames.map((name) => ({
          metric_name: name,
          weight: 10,
        })),
      ],
    }));
  }

  async function doSave() {
    if (!(form.phase && form.positions.length > 0)) {
      return;
    }
    setSaving(true);
    setError("");

    try {
      await saveCustomArchetype({
        name: form.name,
        phase: form.phase,
        positions: form.positions,
        metrics: form.metrics.map((m) => ({
          metric_name: m.metric_name,
          weight: m.weight,
        })),
        provenance: "user",
      });
      await recomputeDerived();
      const archs = await getArchetypes();
      setArchetypes(archs);
      setEditingId(`${form.name}::${form.phase}`);
      setEditingProvenance("user");
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  }

  function handleSave() {
    const matchesExisting = archetypes.some(
      (a) =>
        a.provenance === "user" &&
        a.name === form.name &&
        (a.phase === form.phase || a.phase === "Both" || form.phase === "Both")
    );
    if (matchesExisting) {
      setConfirmOpen(true);
    } else {
      doSave();
    }
  }

  async function handleDelete() {
    if (!editingId) {
      return;
    }
    const [name, phase] = editingId.split("::");
    try {
      await deleteArchetype(name, phase);
      await recomputeDerived();
      const archs = await getArchetypes();
      setArchetypes(archs);
      handleNew();
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleRestorePresets() {
    try {
      const archs = await restorePresetArchetypes();
      await recomputeDerived();
      setArchetypes(archs);
    } catch (err) {
      setError(String(err));
    }
  }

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
        <aside className="w-72 shrink-0 border-[#242928] border-r p-4">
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

export const Component = ArchetypesPage;
