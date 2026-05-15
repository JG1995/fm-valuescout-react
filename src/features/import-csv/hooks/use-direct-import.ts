import { open } from "@tauri-apps/plugin-dialog";
import { useState } from "react";
import type { ImportType } from "@/features/import-csv/types";
import { importCsv, onImportProgress } from "@/lib/tauri";

export type DirectImportStatus =
  | "idle"
  | "picking"
  | "importing"
  | "success"
  | "error";

export function useDirectImport(sourceType: ImportType) {
  const [status, setStatus] = useState<DirectImportStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");

  async function start() {
    setStatus("picking");
    setProgress(0);
    setErrorMessage("");

    const selected = await open({
      multiple: false,
      filters: [{ name: "CSV", extensions: ["csv"] }],
    });

    if (!selected) {
      setStatus("idle");
      return;
    }

    setStatus("importing");

    const unlisten = await onImportProgress((p) => setProgress(p));

    try {
      await importCsv(selected, sourceType);
      unlisten();
      setStatus("success");
    } catch (err) {
      unlisten();
      setErrorMessage(String(err));
      setStatus("error");
    }
  }

  function reset() {
    setStatus("idle");
    setProgress(0);
    setErrorMessage("");
  }

  return { status, progress, errorMessage, start, reset };
}
