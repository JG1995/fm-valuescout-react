import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArchetypeForm,
  ArchetypeList,
  ConfirmOverwriteDialog,
  MetricPickerModal,
} from "@/features/archetype-editor";
import type { BuilderFormData } from "@/features/archetype-editor/types";
import {
  deleteCustomArchetype,
  getArchetypes,
  getAvailableMetrics,
  saveCustomArchetype,
} from "@/lib/tauri";
import type { Archetype } from "@/lib/types";

function makeKey(a: Archetype): string {
  return `${a.name}::${a.phase}::${a.position_group}`;
}

const EMPTY_FORM: BuilderFormData = {
  name: "",
  phase: "",
  positionGroup: "",
  metrics: [],
};

export function ArchetypesPage() {
  const [archetypes, setArchetypes] = useState<Archetype[]>([]);
  const [availableMetrics, setAvailableMetrics] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<BuilderFormData>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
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

  const positionMapping = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const a of archetypes) {
      if (a.is_custom) {
        continue;
      }
      if (!map[a.position_group]) {
        map[a.position_group] = [];
      }
      map[a.position_group].push(...a.positions);
    }
    for (const key of Object.keys(map)) {
      map[key] = [...new Set(map[key])];
    }
    return map;
  }, [archetypes]);

  const totalWeight = useMemo(
    () => form.metrics.reduce((s, m) => s + m.weight, 0),
    [form.metrics]
  );

  function handleSelect(arch: Archetype) {
    setForm({
      name: arch.name,
      phase: arch.phase as BuilderFormData["phase"],
      positionGroup: arch.position_group,
      metrics: arch.metrics.map((m) => ({
        metric_name: m.metric_name,
        weight: m.weight,
      })),
    });
    setEditingId(makeKey(arch));
  }

  function handleNew() {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setError("");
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
    if (!(form.phase && form.positionGroup)) {
      return;
    }
    setSaving(true);
    setError("");

    try {
      const positions = positionMapping[form.positionGroup] ?? [];
      await saveCustomArchetype({
        name: form.name,
        phase: form.phase,
        position_group: form.positionGroup,
        positions,
        metrics: form.metrics.map((m) => ({
          metric_name: m.metric_name,
          weight: m.weight,
        })),
        is_custom: true,
      });
      const archs = await getArchetypes();
      setArchetypes(archs);
      setEditingId(`${form.name}::${form.phase}::${form.positionGroup}`);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  }

  function handleSave() {
    const matchesExisting = archetypes.some(
      (a) =>
        a.is_custom &&
        a.name === form.name &&
        a.phase === form.phase &&
        a.position_group === form.positionGroup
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
    const [name, phase, group] = editingId.split("::");
    try {
      await deleteCustomArchetype(name, phase, group);
      const archs = await getArchetypes();
      setArchetypes(archs);
      handleNew();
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
            form={form}
            onAddMetric={() => setModalOpen(true)}
            onChange={setForm}
            onDelete={handleDelete}
            onSave={handleSave}
            saving={saving}
            totalWeight={totalWeight}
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
