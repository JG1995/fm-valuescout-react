import { useCallback, useEffect, useState } from "react";
import { getDataStatus } from "@/lib/tauri";
import type { DataStatus } from "@/lib/types";

interface UseDataStatusOptions {
  autoLoad?: boolean;
}

export function useDataStatus({ autoLoad = true }: UseDataStatusOptions = {}) {
  const [dataStatus, setDataStatus] = useState<DataStatus | null>(null);
  const [dataStatusLoading, setDataStatusLoading] = useState(autoLoad);

  const loadDataStatus = useCallback(async () => {
    setDataStatusLoading(true);
    const s = await getDataStatus();
    setDataStatus(s);
    setDataStatusLoading(false);
  }, []);

  useEffect(() => {
    if (autoLoad) {
      loadDataStatus();
    }
  }, [autoLoad, loadDataStatus]);

  return { dataStatus, dataStatusLoading, loadDataStatus };
}
