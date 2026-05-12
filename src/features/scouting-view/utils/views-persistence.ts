import type { ScoutingView } from "@/features/scouting-view/types/views";

const STORAGE_KEY = "fm-valuescout-scouting-views";

export function loadViews(): ScoutingView[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed;
  } catch {
    return [];
  }
}

export function saveViews(views: ScoutingView[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(views));
  } catch {
    // localStorage full or unavailable — silently ignore
  }
}
