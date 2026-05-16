import { useState } from "react";
import { useAvailableMetrics } from "@/hooks/use-available-metrics";
import { useFetchOnce } from "@/hooks/use-fetch-once";
import { mutateAndRecompute } from "@/lib/mutate-and-recompute";
import {
  deleteCustomMetric,
  getCustomMetrics,
  restorePresetMetrics,
  saveCustomMetric,
} from "@/lib/tauri";
import type { CustomMetric, MetricProvenance } from "@/lib/types";

export function useCustomMetricsEditor() {
  const [metrics, setMetrics] = useState<CustomMetric[]>([]);
  const { availableMetrics, fetchMetrics } = useAvailableMetrics();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeName, setActiveName] = useState<string | null>(null);
  const [activeProvenance, setActiveProvenance] =
    useState<MetricProvenance | null>(null);

  const [name, setName] = useState("");
  const [formula, setFormula] = useState("");
  const [formulaError, setFormulaError] = useState("");
  const [saving, setSaving] = useState(false);

  useFetchOnce(
    getCustomMetrics,
    (m) => {
      setMetrics(m);
      setLoading(false);
    },
    (err) => {
      setError(err);
      setLoading(false);
    }
  );

  function handleSelectMetric(metric: CustomMetric) {
    setActiveName(metric.name);
    setActiveProvenance(metric.provenance ?? "user");
    setName(metric.name);
    setFormula(metric.formula);
    setFormulaError("");
  }

  function handleNew() {
    setActiveName(null);
    setActiveProvenance(null);
    setName("");
    setFormula("");
    setFormulaError("");
  }

  function handleDuplicate() {
    setActiveName(null);
    setActiveProvenance(null);
  }

  async function handleSave() {
    if (!(name.trim() && formula.trim())) {
      return;
    }

    setSaving(true);
    setError("");
    setFormulaError("");

    try {
      await mutateAndRecompute({
        mutate: () =>
          saveCustomMetric({
            name: name.trim(),
            formula: formula.trim(),
            provenance: "user",
          }),
        refetchDomain: getCustomMetrics,
        onDomainData: setMetrics,
        onError: (msg) => {
          if (msg.includes("Unknown metric")) {
            setFormulaError(msg);
          } else {
            setError(msg);
          }
        },
      });
      await fetchMetrics();
      setActiveName(name.trim());
      setActiveProvenance("user");
    } catch {
      // error already handled
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(targetName: string) {
    try {
      await mutateAndRecompute({
        mutate: () => deleteCustomMetric(targetName),
        refetchDomain: getCustomMetrics,
        onDomainData: setMetrics,
        onError: setError,
      });
      await fetchMetrics();
      if (activeName === targetName) {
        handleNew();
      }
    } catch {
      // error already handled
    }
  }

  async function handleRestorePresets() {
    try {
      await mutateAndRecompute({
        mutate: restorePresetMetrics,
        refetchDomain: getCustomMetrics,
        onDomainData: setMetrics,
        onError: setError,
      });
      await fetchMetrics();
    } catch {
      // error already handled
    }
  }

  const isEditingExisting = activeName !== null;
  const isPreset = activeProvenance === "preset";
  const isReadonly = isPreset;
  const canSave =
    !isReadonly &&
    name.trim().length > 0 &&
    formula.trim().length > 0 &&
    !saving;

  const presetMetrics = metrics.filter((m) => m.provenance === "preset");
  const userMetrics = metrics.filter((m) => m.provenance !== "preset");

  return {
    metrics,
    availableMetrics,
    loading,
    error,
    activeName,
    activeProvenance,
    name,
    formula,
    formulaError,
    saving,
    handleSelectMetric,
    handleNew,
    handleDuplicate,
    handleSave,
    handleDelete,
    handleRestorePresets,
    isEditingExisting,
    isPreset,
    isReadonly,
    canSave,
    presetMetrics,
    userMetrics,
    setName,
    setFormula,
  };
}
