import { useState } from "react";
import { useAvailableMetrics } from "@/hooks/use-available-metrics";
import { useFetchOnce } from "@/hooks/use-fetch-once";
import { mutateAndRecompute } from "@/lib/mutate-and-recompute";
import {
  deleteArchetype,
  getArchetypes,
  restorePresetArchetypes,
  saveCustomArchetype,
} from "@/lib/tauri";
import type { Archetype, ArchetypeProvenance } from "@/lib/types";
import { EMPTY_FORM } from "../constants";
import type { BuilderFormData } from "../types";
import { makeKey } from "../utils/make-key";

export function useArchetypeEditor() {
  const [archetypes, setArchetypes] = useState<Archetype[]>([]);
  const { availableMetrics, fetchMetrics } = useAvailableMetrics();
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<BuilderFormData>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingProvenance, setEditingProvenance] =
    useState<ArchetypeProvenance | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useFetchOnce(
    getArchetypes,
    (archs) => {
      setArchetypes(archs);
      setLoading(false);
    },
    (err) => {
      setError(err);
      setLoading(false);
    }
  );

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
      await mutateAndRecompute({
        mutate: () =>
          saveCustomArchetype({
            name: form.name,
            phase: form.phase,
            positions: form.positions,
            metrics: form.metrics.map((m) => ({
              metric_name: m.metric_name,
              weight: m.weight,
            })),
            provenance: "user",
          }),
        refetchDomain: getArchetypes,
        onDomainData: setArchetypes,
        onError: setError,
      });
      await fetchMetrics();
      setEditingId(`${form.name}::${form.phase}`);
      setEditingProvenance("user");
    } catch {
      // error already handled by mutateAndRecompute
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
      await mutateAndRecompute({
        mutate: () => deleteArchetype(name, phase),
        refetchDomain: getArchetypes,
        onDomainData: setArchetypes,
        onError: setError,
      });
      await fetchMetrics();
      handleNew();
    } catch {
      // error already handled
    }
  }

  async function handleRestorePresets() {
    try {
      await mutateAndRecompute({
        mutate: restorePresetArchetypes,
        refetchDomain: getArchetypes,
        onDomainData: setArchetypes,
        onError: setError,
      });
      await fetchMetrics();
    } catch {
      // error already handled
    }
  }

  return {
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
  };
}
