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

  sorting: SortingState;

  weight: number;
}
