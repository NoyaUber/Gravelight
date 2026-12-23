/** The seven heroes. Each brings its own weapon, body and knack; only the Wanderer chooses weapons. */

import type { HeroLook } from "../art/hero";
import type { Mods } from "./mods";
import type { WeaponId } from "./weapons";

export type ClassId = "knight" | "lancer" | "berserker" | "assassin" | "ranger" | "mage" | "wanderer";

export interface ClassDef {
  name: string;
  /** The fixed weapon, or null when the player picks. */
  weapon: WeaponId | null;
  role: string;
  text: string;
  hp: number;
  mp: number;
  /** Always-on knack, in the same terms the skill tree uses. */
  mods: Mods;
  passive: string;
  /** Health, attack, speed and magic out of five, for the character card. */
  rating: [number, number, number, number];
  look: Pick<HeroLook, "hat" | "outfit" | "color" | "trim" | "cape">;
}

export const CLASSES: Record<ClassId, ClassDef> = {
  knight: {
    name: "Knight", weapon: "sword", role: "Tough all-rounder",
    text: "Sword and discipline. Takes a beating and gives it back.",
    hp: 130, mp: 50, mods: { armor: 10 }, passive: "Oath: take 10% less damage",
    rating: [4, 3, 2, 2], look: { hat: 1, outfit: 0, color: 0, trim: 1, cape: 2 },
  },
  lancer: {
    name: "Lancer", weapon: "spear", role: "Long reach",
    text: "Keeps every foe at the point of the spear.",
    hp: 115, mp: 55, mods: { reach: 5, slayer: 10 }, passive: "Dragonslayer: longer reach, +10% against bosses",
    rating: [3, 3, 3, 2], look: { hat: 0, outfit: 0, color: 5, trim: 8, cape: 1 },
  },
  berserker: {
    name: "Berserker", weapon: "axe", role: "Heavy hitter",
    text: "Slow to swing, impossible to stop.",
    hp: 145, mp: 40, mods: { fury: 25 }, passive: "Bloodrage: +25% damage below half health",
    rating: [5, 5, 1, 1], look: { hat: 4, outfit: 1, color: 1, trim: 6, cape: 0 },
  },
  assassin: {
    name: "Assassin", weapon: "daggers", role: "Fast and fragile",
    text: "Strikes twice before anyone sees once.",
    hp: 105, mp: 60, mods: { crit: 10, speed: 6, leech: 3 }, passive: "Shadow: more double hits, quick feet, heals on kills",
    rating: [2, 4, 5, 2], look: { hat: 2, outfit: 1, color: 6, trim: 3, cape: 1 },
  },
  ranger: {
    name: "Ranger", weapon: "bow", role: "Ranged hunter",
    text: "Never lets the fight get close.",
    hp: 100, mp: 60, mods: { reach: 4, critDmg: 25 }, passive: "Marksman: double hits land 25% harder",
    rating: [2, 4, 4, 2], look: { hat: 7, outfit: 1, color: 2, trim: 8, cape: 1 },
  },
  mage: {
    name: "Mage", weapon: "staff", role: "Spellcaster",
    text: "Deep mana and the strongest spells.",
    hp: 90, mp: 95, mods: { regen: 2, skill: 15 }, passive: "Wellspring: +2 mana a second, +15% skill damage",
    rating: [1, 3, 3, 5], look: { hat: 3, outfit: 2, color: 3, trim: 8, cape: 0 },
  },
  wanderer: {
    name: "Wanderer", weapon: null, role: "Choose your weapons",
    text: "An ordinary traveller who carries any two weapons and fights with their basic moves.",
    hp: 110, mp: 60, mods: { wisdom: 8 }, passive: "Curious: +8% experience, swaps two weapons",
    rating: [3, 3, 3, 3], look: { hat: 6, outfit: 3, color: 4, trim: 5, cape: 1 },
  },
};

export const CLASS_IDS = Object.keys(CLASSES) as ClassId[];
export const isClassId = (value: unknown): value is ClassId => CLASS_IDS.includes(value as ClassId);
