import { open } from "@tauri-apps/plugin-dialog";
import { useState } from "react";
import { useNavigate } from "react-router";
import type { ImportStatus } from "@/features/import-csv/types";
import { importCsv, onImportProgress } from "@/lib/tauri";

export function useImport() {
  const [filePath, setFilePath] = useState<string | null>(null);
  const [status, setStatus] = useState<ImportStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [playerCount, setPlayerCount] = useState(0);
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
      const result = await importCsv(filePath);
      unlisten();
      setPlayerCount(result.player_count);
      setStatus("success");
      setTimeout(() => navigate("/transfers"), 1500);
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
    setPlayerCount(0);
  }

  return {
    filePath,
    status,
    progress,
    errorMessage,
    playerCount,
    handlePickFile,
    handleImport,
    isBusy,
    reset,
  };
}
