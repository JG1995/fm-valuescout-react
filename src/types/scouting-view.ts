import type { SortingState } from "@tanstack/react-table";

export interface ScoutingView {
  comparisonPool: "position" | "all";
  createdAt: number;

  displayColumns: string[] | null;
  id: string;
  ipPositions: string[];
  name: string;
  oopPositions: string[];
  positionMatchMode: "any" | "all";

  selectedIPName: string | null;
  selectedIPPhase: string | null;
  selectedOPName: string | null;
  selectedOPPhase: string | null;
  sorting: SortingState;

  weight: number;
}
