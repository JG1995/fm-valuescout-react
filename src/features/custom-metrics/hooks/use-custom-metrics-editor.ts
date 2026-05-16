import { useEffect, useRef, useState } from "react";
import {
  deleteCustomMetric,
  getAvailableMetrics,
  getCustomMetrics,
  recomputeDerived,
  restorePresetMetrics,
  saveCustomMetric,
} from "@/lib/tauri";
import type { CustomMetric, MetricProvenance } from "@/lib/types";

export function useCustomMetricsEditor() {
  const [metrics, setMetrics] = useState<CustomMetric[]>([]);
  const [availableMetrics, setAvailableMetrics] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeName, setActiveName] = useState<string | null>(null);
  const [activeProvenance, setActiveProvenance] =
    useState<MetricProvenance | null>(null);

  const [name, setName] = useState("");
  const [formula, setFormula] = useState("");
  const [formulaError, setFormulaError] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchedRef = useRef(false);

  useEffect(() => {
    if (fetchedRef.current) {
      return;
    }
    fetchedRef.current = true;

    Promise.all([getCustomMetrics(), getAvailableMetrics()])
      .then(([m, am]) => {
        setMetrics(m);
        setAvailableMetrics(am);
      })
      .catch((err) => setError(String(err)))
      .finally(() => setLoading(false));
  }, []);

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
      await saveCustomMetric({
        name: name.trim(),
        formula: formula.trim(),
        provenance: "user",
      });
      await recomputeDerived();
      const list = await getCustomMetrics();
      const updatedAvailable = await getAvailableMetrics();
      setMetrics(list);
      setAvailableMetrics(updatedAvailable);
      setActiveName(name.trim());
      setActiveProvenance("user");
    } catch (err) {
      const msg = String(err);
      if (msg.includes("Unknown metric")) {
        setFormulaError(msg);
      } else {
        setError(msg);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(targetName: string) {
    try {
      await deleteCustomMetric(targetName);
      await recomputeDerived();
      const list = await getCustomMetrics();
      const updatedAvailable = await getAvailableMetrics();
      setMetrics(list);
      setAvailableMetrics(updatedAvailable);
      if (activeName === targetName) {
        handleNew();
      }
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleRestorePresets() {
    try {
      const list = await restorePresetMetrics();
      await recomputeDerived();
      const updatedAvailable = await getAvailableMetrics();
      setMetrics(list);
      setAvailableMetrics(updatedAvailable);
    } catch (err) {
      setError(String(err));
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
