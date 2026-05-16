import type { Archetype } from "@/lib/types";

export function makeKey(a: Archetype): string {
  return `${a.name}::${a.phase}`;
}
