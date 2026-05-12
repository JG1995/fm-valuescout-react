import type { SortingState } from "@tanstack/react-table";

export interface ScoutingView {
  comparisonPool: "position" | "all";
  createdAt: number;

  displayColumns: string[] | null;
  id: string;
  name: string;
  requireAllPositions: boolean;

  selectedIPName: string | null;
  selectedIPPhase: string | null;
  selectedOPName: string | null;
  selectedOPPhase: string | null;
  sorting: SortingState;

  weight: number;
}
