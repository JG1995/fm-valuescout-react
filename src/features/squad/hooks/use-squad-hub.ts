import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useArchetypes } from "@/hooks/use-archetypes";
import {
  getDataStatus,
  getRecruitmentGaps,
  getSquadConfig,
  getTactics,
  loadStartingXi,
} from "@/lib/tauri";
import type {
  DataStatus,
  RecruitmentGap,
  SquadConfig,
  Tactic,
} from "@/lib/types";
import { useScoutingStore } from "@/stores/scouting-store";
import { buildPositionArchMap } from "../utils/position-arch-map";

export function useSquadHub() {
  const navigate = useNavigate();
  const [config, setConfig] = useState<SquadConfig | null>(null);
  const [tactics, setTactics] = useState<Tactic[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dataStatus, setDataStatus] = useState<DataStatus | null>(null);
  const [dataStatusLoading, setDataStatusLoading] = useState(true);

  const { ipOptions, opOptions } = useArchetypes();
  const setSelectedIP = useScoutingStore((s) => s.setSelectedIP);
  const setSelectedOP = useScoutingStore((s) => s.setSelectedOP);
  const setIpPositions = useScoutingStore((s) => s.setIpPositions);
  const setOopPositions = useScoutingStore((s) => s.setOopPositions);
  const restoreLastState = useScoutingStore((s) => s.restoreLastState);

  const loadDataStatus = useCallback(async () => {
    setDataStatusLoading(true);
    const s = await getDataStatus();
    setDataStatus(s);
    setDataStatusLoading(false);
  }, []);

  const loadConfig = useCallback(async () => {
    const c = await getSquadConfig();
    setConfig(c);
  }, []);

  const loadTactics = useCallback(async () => {
    const t = await getTactics();
    setTactics(t);
  }, []);

  useEffect(() => {
    loadDataStatus();
    loadConfig();
    loadTactics();
  }, [loadDataStatus, loadConfig, loadTactics]);

  const selectedTactic = useMemo(
    () =>
      config?.selected_tactic_id == null
        ? null
        : (tactics.find((t) => t.id === config.selected_tactic_id) ?? null),
    [config?.selected_tactic_id, tactics]
  );

  const allPositions = useMemo(
    () =>
      selectedTactic ? [...buildPositionArchMap(selectedTactic).keys()] : [],
    [selectedTactic]
  );

  const [recruitmentData, setRecruitmentData] = useState<RecruitmentGap[]>([]);
  const [allRecruitmentGaps, setAllRecruitmentGaps] = useState<
    RecruitmentGap[]
  >([]);
  const [recruitmentLoading, setRecruitmentLoading] = useState(false);
  const [recruitmentError, setRecruitmentError] = useState("");
  const [overviewModalOpen, setOverviewModalOpen] = useState(false);
  const [hasSavedLineup, setHasSavedLineup] = useState(false);

  const loadRecruitmentData = useCallback(async () => {
    if (!selectedTactic) {
      return;
    }

    setRecruitmentLoading(true);
    setRecruitmentError("");

    try {
      let lineupExists = false;
      try {
        const lineup = await loadStartingXi(selectedTactic.id);
        lineupExists = lineup !== null;
      } catch {
        /* saved lineup may not exist */
      }
      setHasSavedLineup(lineupExists);

      const gaps = await getRecruitmentGaps(selectedTactic.id);
      setAllRecruitmentGaps(gaps);
      setRecruitmentData(gaps.slice(0, 3));
    } catch (e) {
      const msg = String(e);
      if (msg.includes("No squad data")) {
        setRecruitmentData([]);
        setAllRecruitmentGaps([]);
      } else {
        setRecruitmentError(msg);
      }
    } finally {
      setRecruitmentLoading(false);
    }
  }, [selectedTactic]);

  useEffect(() => {
    if (selectedTactic) {
      loadRecruitmentData();
    } else {
      setRecruitmentData([]);
      setAllRecruitmentGaps([]);
      setHasSavedLineup(false);
    }
  }, [selectedTactic, loadRecruitmentData]);

  const handleTacticSelect = useCallback(() => {
    loadConfig();
    loadTactics();
  }, [loadConfig, loadTactics]);

  const handleNavigateToScouting = useCallback(
    (position: string) => {
      if (!selectedTactic) {
        return;
      }
      const posArchMap = buildPositionArchMap(selectedTactic);
      const arch = posArchMap.get(position);
      if (!arch) {
        navigate("/transfers");
        return;
      }
      restoreLastState(ipOptions, opOptions);
      const allOptions = [...ipOptions, ...opOptions];
      const ip =
        arch.ipArch && arch.ipPhase
          ? (allOptions.find(
              (o) => o.name === arch.ipArch && o.phase === arch.ipPhase
            ) ?? null)
          : null;
      const op =
        arch.opArch && arch.opPhase
          ? (allOptions.find(
              (o) => o.name === arch.opArch && o.phase === arch.opPhase
            ) ?? null)
          : null;
      setSelectedIP(ip);
      setSelectedOP(op);
      setIpPositions([arch.ipPosition]);
      setOopPositions([arch.oopPosition]);
      navigate("/transfers");
    },
    [
      selectedTactic,
      ipOptions,
      opOptions,
      setSelectedIP,
      setSelectedOP,
      setIpPositions,
      setOopPositions,
      restoreLastState,
      navigate,
    ]
  );

  return {
    config,
    dataStatus,
    dataStatusLoading,
    dialogOpen,
    setDialogOpen,
    selectedTactic,
    allPositions,
    recruitmentData,
    allRecruitmentGaps,
    recruitmentLoading,
    recruitmentError,
    hasSavedLineup,
    overviewModalOpen,
    setOverviewModalOpen,
    loadDataStatus,
    handleTacticSelect,
    handleNavigateToScouting,
  };
}
