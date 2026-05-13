import { open } from "@tauri-apps/plugin-dialog";
import { useState } from "react";
import { useNavigate } from "react-router";
import type { ImportStatus, ImportType } from "@/features/import-csv/types";
import { importCsv, onImportProgress } from "@/lib/tauri";

export function useImport({ onClose }: { onClose: () => void }) {
  const [filePath, setFilePath] = useState<string | null>(null);
  const [sourceType, setSourceType] = useState<ImportType>("scouting");
  const [status, setStatus] = useState<ImportStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const navigate = useNavigate();

  async function handlePickFile() {
    setStatus("picking");
    const selected = await open({
      multiple: false,
      filters: [{ name: "CSV", extensions: ["csv"] }],
    });
    if (selected) {
      setFilePath(selected);
      setStatus("idle");
    } else {
      setStatus("idle");
    }
  }

  async function handleImport() {
    if (!filePath) {
      return;
    }

    setStatus("importing");
    setProgress(0);
    setErrorMessage("");

    const unlisten = await onImportProgress((p) => setProgress(p));

    try {
      await importCsv(filePath, sourceType);
      unlisten();
      onClose();
      navigate(sourceType === "scouting" ? "/transfers" : "/squad/table");
    } catch (err) {
      unlisten();
      setErrorMessage(String(err));
      setStatus("error");
    }
  }

  const isBusy = status === "picking" || status === "importing";

  function reset() {
    setFilePath(null);
    setStatus("idle");
    setProgress(0);
    setErrorMessage("");
    setSourceType("scouting");
  }

  return {
    filePath,
    sourceType,
    status,
    progress,
    errorMessage,
    handlePickFile,
    handleImport,
    setSourceType,
    isBusy,
    reset,
  };
}
