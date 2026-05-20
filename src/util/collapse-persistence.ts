const STORAGE_KEY = "fm-valuescout-ui-collapsed-sections";

const DEFAULTS: Record<string, string[]> = {
  "archetype-list": ["Community"],
  "custom-metrics": ["Community"],
  "archetype-panel": ["Community"],
};

function loadAll(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      return {};
    }
    return parsed;
  } catch {
    return {};
  }
}

function saveAll(data: Record<string, string[]>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // localStorage full or unavailable — silently ignore
  }
}

export function loadCollapsed(viewId: string): Set<string> {
  const all = loadAll();
  const stored = all[viewId];
  if (Array.isArray(stored)) {
    return new Set(stored);
  }
  const fallback = DEFAULTS[viewId] ?? [];
  return new Set(fallback);
}

export function saveCollapsed(viewId: string, collapsed: Set<string>): void {
  const all = loadAll();
  all[viewId] = [...collapsed];
  saveAll(all);
}
