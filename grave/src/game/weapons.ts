import type { SfxName } from "./audio";

export type WeaponId = "sword" | "spear" | "axe" | "daggers" | "bow" | "staff";

export interface WeaponDef {
  name: string;
  text: string;
  /** Arc swing, straight stab, held draw, or thrown spell. */
  style: "sweep" | "thrust" | "draw" | "cast";
  damage: number;
  cooldown: number;
  swing: number;
  /** Melee length, or how far a shot carries. */
  reach: number;
  /** Half the sweep, in radians. */
  arc: number;
  push: number;
  /** Small step into the blow. */
  lunge: number;
  crit: number;
  /** Walking speed while attacking, as a share of normal. */
  moveFactor: number;
  /** Mana won back per foe struck. */
  mana: number;
  deflects?: boolean;
  stagger?: boolean;
  /** 1 if holding it makes you quicker on your feet. */
  agility: number;
  sfx: SfxName;
  /** Power, speed and reach out of five, for the weapon cards. */
  rating: [number, number, number];
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  sword: {
    name: "Sword",
    text: "Quick, wide and dependable. Swats hostile shots out of the air.",
    style: "sweep", damage: 1.12, cooldown: 0.35, swing: 0.2, reach: 25, arc: 1.25, push: 130, lunge: 2.5,
    crit: 0, moveFactor: 0.55, mana: 1.5, agility: 0, deflects: true, sfx: "swing", rating: [3, 3, 2],
  },
  spear: {
    name: "Spear",
    text: "Long thrusts skewer a whole line. The tip hits hardest.",
    style: "thrust", damage: 1.08, cooldown: 0.44, swing: 0.2, reach: 40, arc: 0.2, push: 180, lunge: 1.5,
    crit: 0, moveFactor: 0.45, mana: 1.5, agility: 0, sfx: "thrust", rating: [3, 2, 4],
  },
  axe: {
    name: "Battle axe",
    text: "Slow, huge cleaves that hurl foes back and break their attacks.",
    style: "sweep", damage: 1.9, cooldown: 0.72, swing: 0.3, reach: 27, arc: 2.2, push: 270, lunge: 2,
    crit: 0, moveFactor: 0.3, mana: 2.5, agility: 0, deflects: true, stagger: true, sfx: "cleave", rating: [5, 1, 2],
  },
  daggers: {
    name: "Twin daggers",
    text: "Short, fast cuts that often hit double. You run and dash more freely.",
    style: "sweep", damage: 0.8, cooldown: 0.18, swing: 0.13, reach: 22, arc: 1, push: 75, lunge: 3,
    crit: 0.22, moveFactor: 0.85, mana: 0.7, agility: 1, sfx: "stab", rating: [2, 5, 1],
  },
  bow: {
    name: "Longbow",
    text: "Hold to draw. A full draw hits hard and punches through.",
    style: "draw", damage: 1.4, cooldown: 0.18, swing: 0, reach: 180, arc: 0, push: 110, lunge: 0,
    crit: 0, moveFactor: 0.5, mana: 0, agility: 0, sfx: "shoot", rating: [4, 2, 5],
  },
  staff: {
    name: "Arcane staff",
    text: "Seeking orbs that burst on impact and feed your mana.",
    style: "cast", damage: 0.75, cooldown: 0.46, swing: 0.18, reach: 148, arc: 0, push: 70, lunge: 0,
    crit: 0, moveFactor: 0.7, mana: 3, agility: 0, sfx: "cast", rating: [2, 3, 4],
  },
};

export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const isWeaponId = (value: unknown): value is WeaponId => WEAPON_IDS.includes(value as WeaponId);

/** Seconds to draw the bow fully, and the shortest draw that looses an arrow. */
export const BOW_FULL = 0.55;
export const BOW_MIN = 0.12;
