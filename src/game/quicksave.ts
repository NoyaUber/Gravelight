/** A snapshot of everything about a moment in a run, taken on demand. */

import type { HeroStats, RunStats } from "./world";

export interface QuickSave {
  when: number;
  floor: number;
  seed: number;
  hero: HeroStats;
  run: RunStats;
  /** Unopened chests, and where the slain lie, so a floor comes back as it was. */
  openedChests: number[];
  urns: Array<{ x: number; y: number }>;
  slain: number;
  alive: Array<{ kind: string; x: number; y: number; hp: number; state: string }>;
  pickups: Array<{ kind: string; x: number; y: number; value: number }>;
  hasKey: boolean;
}

export const QUICKSAVE_KEY = "gravelight.quick.v1";
export const QUICKSAVE_MAX = 3;

/** What survives storage, in the order used when loading. */
export function readQuickSave(raw: unknown): QuickSave | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Partial<QuickSave>;
  if (!Number.isInteger(s.floor) || !Number.isInteger(s.seed) || !s.hero || !s.run) return null;
  return s as QuickSave;
}
