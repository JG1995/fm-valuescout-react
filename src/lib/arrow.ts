import { tableFromIPC } from "apache-arrow";
import type { PlayerRow } from "./types";

export function deserializePlayerData(bytes: ArrayBuffer): PlayerRow[] {
  const table = tableFromIPC(new Uint8Array(bytes));
  const rows: PlayerRow[] = [];

  for (let i = 0; i < table.numRows; i++) {
    rows.push(table.get(i) as unknown as PlayerRow);
  }

  return rows;
}
