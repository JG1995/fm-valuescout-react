import { useEffect, useState } from "react";
import { getPlayerProfile } from "@/lib/tauri";
import type { PlayerProfile } from "@/lib/types";

type ProfileStatus = "loading" | "results" | "no-data" | "error";

export function usePlayerProfile(uid: number) {
  const [data, setData] = useState<PlayerProfile | null>(null);
  const [status, setStatus] = useState<ProfileStatus>("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function fetchProfile() {
      setStatus("loading");
      setError("");

      try {
        const profile = await getPlayerProfile(uid);
        if (cancelled) {
          return;
        }
        setData(profile);
        setStatus("results");
      } catch (err) {
        if (cancelled) {
          return;
        }
        const msg = String(err);
        if (msg.includes("No data imported")) {
          setStatus("no-data");
          setError("No data imported yet.");
        } else {
          setStatus("error");
          setError(msg);
        }
      }
    }

    fetchProfile();

    return () => {
      cancelled = true;
    };
  }, [uid]);

  return { data, status, error };
}
