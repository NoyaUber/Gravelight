/**
 * The skill trees. Every branch has the same shape, read from the centre out:
 *
 *                      ┌─ left ──┐              ┌─ first new node
 *   entry ── skill ──┤         ├── ULTIMATE ──┤
 *                      └─ right ─┘              └─ second new node
 *
 * The ultimate opens once one of the pair is learned and enough points sit in
 * the branch; taking it opens two more.
 */

import { ABILITIES } from "./abilities";
import type { ClassId } from "./classes";
import { MOD_ICON, type ModKey, type Mods } from "./mods";

export type NodeKey = "a" | "s" | "l" | "r" | "u" | "x" | "y";

export interface TreeNode {
  id: string;
  branch: number;
  key: NodeKey;
  name: string;
  max: number;
  /** Skill points per rank. */
  cost: number;
  icon: string;
  mods?: Mods;
  skill?: string;
}

export interface Branch {
  name: string;
  color: string;
  nodes: TreeNode[];
}

export const SKILL_POINTS_AT_START = 2;
/** One point a level, and a bonus one every fifth level. */
export const skillPointsAtLevel = (level: number) => (level % 5 === 0 ? 2 : 1);
export const skillPointsEarned = (level: number) => SKILL_POINTS_AT_START + (level - 1) + Math.floor(level / 5);

/** Points that must sit in a branch before its ultimate opens. */
export const ULTIMATE_GATE = 6;

/** Which nodes each one hangs from; any one of them is enough. */
export const PARENTS: Record<NodeKey, NodeKey[]> = { a: [], s: ["a"], l: ["s"], r: ["s"], u: ["l", "r"], x: ["u"], y: ["u"] };

const SHAPE: Record<NodeKey, { max: number; cost: number }> = {
  a: { max: 3, cost: 1 }, s: { max: 3, cost: 1 }, l: { max: 3, cost: 1 }, r: { max: 3, cost: 1 },
  u: { max: 3, cost: 2 }, x: { max: 1, cost: 3 }, y: { max: 1, cost: 3 },
};

/** A passive is a name and its bonus per rank; a string is the id of a skill. */
type Entry = [string, Mods] | string;

interface BranchSpec {
  name: string;
  entry: Entry;
  skill: string;
  left: Entry;
  right: Entry;
  ultimate: string;
  x: Entry;
  y: Entry;
}

const branch = (name: string, entry: Entry, skill: string, left: Entry, right: Entry, ultimate: string, x: Entry, y: Entry): BranchSpec => ({
  name, entry, skill, left, right, ultimate, x, y,
});

const SPECS: Record<ClassId, BranchSpec[]> = {
  knight: [
    branch("Blade", ["Keen Edge", { power: 6 }], "sword0", ["Swift Wrist", { haste: 6 }], ["Long Steel", { reach: 2 }], "sword2",
      ["Duelist", { crit: 15, critDmg: 30 }], ["Twin Cuts", { echo: 25 }]),
    branch("Aegis", ["Iron Skin", { armor: 4 }], "sword1", ["Thick Blood", { hp: 12 }], ["Spiked Plate", { thorns: 25 }], "sanctuary",
      ["Unbroken", { lastStand: 1 }], ["Bastion", { barrier: 30 }]),
    branch("Faith", ["Devotion", { skill: 6 }], "radiant", ["Prayer", { regen: 1 }], ["Mercy", { recovery: 1 }], "judgment",
      ["Zealot", { cooldown: 20 }], ["Holy Fire", { burn: 25 }]),
    branch("Valor", ["Courage", { slayer: 6 }], "warcry", ["March", { speed: 4 }], ["Rally", { mend: 4 }], "charge",
      ["Champion", { slayer: 30 }], ["Vanguard", { dash: 40 }]),
    branch("Spirit", ["Focus", { mp: 8 }], "bladeorbit", ["Calm Mind", { thrift: 6 }], ["Quickening", { cooldown: 4 }], "sunbreaker",
      ["Sword Saint", { power: 20, haste: 10 }], ["Radiance", { skill: 30 }]),
  ],
  lancer: [
    branch("Vaulting", ["Footwork", { speed: 4 }], "spear0", ["Momentum", { power: 5 }], ["Light Step", { dash: 10 }], "spear2",
      ["Meteoric", { skill: 30 }], ["Ghost Step", { speed: 15, dash: 30 }]),
    branch("Guard", ["Braced", { armor: 4 }], "spear1", ["Stout Heart", { hp: 12 }], ["Riposte", { thorns: 25 }], "dragoncoil",
      ["Immovable", { armor: 18 }], ["Second Life", { lastStand: 1 }]),
    branch("Javelin", ["Strong Arm", { power: 6 }], "javelin", ["Far Throw", { reach: 3 }], ["Sharp Tip", { critDmg: 15 }], "spearrain",
      ["Impale", { execute: 40 }], ["Forked Spear", { echo: 25 }]),
    branch("Storm", ["Static", { daze: 4 }], "thunderthrust", ["Charged", { skill: 6 }], ["Conductor", { mp: 10 }], "heaven",
      ["Stormlord", { daze: 20 }], ["Surge", { cooldown: 22 }]),
    branch("Wind", ["Breeze", { haste: 5 }], "tailwind", ["Gale", { crit: 4 }], ["Fresh Air", { recovery: 1 }], "cyclone",
      ["Tempest", { haste: 20, crit: 10 }], ["Skydancer", { speed: 18 }]),
  ],
  berserker: [
    branch("Fury", ["Temper", { fury: 8 }], "axe0", ["Brawn", { power: 5 }], ["Wild Swing", { crit: 4 }], "axe2",
      ["Rampage", { fury: 40 }], ["Bloodlust", { leech: 10 }]),
    branch("Cleaver", ["Heavy Blade", { power: 6 }], "axe1", ["Wide Arc", { reach: 2 }], ["Concussion", { daze: 5 }], "tornado",
      ["Executioner", { execute: 50 }], ["Double Chop", { echo: 25 }]),
    branch("Ember", ["Kindling", { burn: 6 }], "magma", ["Hot Blood", { skill: 6 }], ["Ash Skin", { armor: 4 }], "volcano",
      ["Wildfire", { blast: 35 }], ["Inferno", { burn: 30, skill: 15 }]),
    branch("Warlord", ["Grit", { hp: 14 }], "roar", ["Hide", { armor: 4 }], ["Vigor", { recovery: 1 }], "titan",
      ["Colossus", { hp: 70, armor: 8 }], ["Refuse to Die", { lastStand: 1 }]),
    branch("Blood", ["Thirst", { leech: 2 }], "bloodpact", ["Feast", { potion: 15 }], ["Frenzy", { haste: 6 }], "earthshatter",
      ["Red Harvest", { leech: 8, power: 10 }], ["War Machine", { cooldown: 22 }]),
  ],
  assassin: [
    branch("Shadow", ["Silent Feet", { speed: 4 }], "daggers0", ["Backstab", { critDmg: 15 }], ["Fleet", { dash: 10 }], "daggers2",
      ["Phantom", { dash: 45 }], ["Deathblow", { execute: 50 }]),
    branch("Venom", ["Coated Blades", { venom: 8 }], "daggers1", ["Toxicology", { skill: 6 }], ["Antidote", { hp: 10 }], "plague",
      ["Virulence", { venom: 30 }], ["Corpse Burst", { blast: 35 }]),
    branch("Trickery", ["Sleight", { crit: 4 }], "smoke", ["Quick Draw", { cooldown: 5 }], ["Light Purse", { thrift: 6 }], "nightfall",
      ["Vanish", { armor: 18 }], ["Cheat Death", { lastStand: 1 }]),
    branch("Flurry", ["Nimble", { haste: 6 }], "knifering", ["Razor", { power: 5 }], ["Flow", { mp: 8 }], "blossom",
      ["Blur", { echo: 30 }], ["Tempo", { haste: 25 }]),
    branch("Hunter", ["Marked Prey", { slayer: 7 }], "clone", ["Patience", { regen: 1 }], ["Opportunist", { execute: 10 }], "reaper",
      ["Contract", { slayer: 35 }], ["Soul Drain", { leech: 10 }]),
  ],
  ranger: [
    branch("Volley", ["Draw Weight", { power: 6 }], "bow0", ["Fletching", { haste: 6 }], ["Longshot", { reach: 8 }], "bow2",
      ["Split Arrow", { multishot: 1 }], ["Rapid Fire", { haste: 25 }]),
    branch("Frost", ["Cold Tips", { chill: 4 }], "bow1", ["Winter Lore", { skill: 6 }], ["Fur Cloak", { armor: 4 }], "blizzard",
      ["Deep Freeze", { chill: 14 }], ["Shatter", { blast: 35 }]),
    branch("Pyre", ["Pitch", { burn: 6 }], "explosive", ["Powder", { skill: 6 }], ["Quiver", { mp: 8 }], "phoenix",
      ["Cinders", { burn: 30 }], ["Reload", { cooldown: 22 }]),
    branch("Survival", ["Forager", { potion: 12 }], "trap", ["Tough Hide", { hp: 12 }], ["Herbs", { recovery: 1 }], "falcon",
      ["Lucky Escape", { lastStand: 1 }], ["Camouflage", { armor: 18 }]),
    branch("Marksman", ["Steady Aim", { crit: 4 }], "eagle", ["Weak Point", { critDmg: 15 }], ["Big Game", { slayer: 7 }], "starpiercer",
      ["Headshot", { execute: 50 }], ["Trueshot", { crit: 18 }]),
  ],
  mage: [
    branch("Storm", ["Spark", { skill: 6 }], "staff0", ["Current", { regen: 1 }], ["Quick Mind", { cooldown: 4 }], "thunderstorm",
      ["Overload", { daze: 20 }], ["Archmage", { skill: 30 }]),
    branch("Ward", ["Runes", { armor: 4 }], "staff1", ["Sigil", { hp: 10 }], ["Mirror", { thorns: 25 }], "timestop",
      ["Spell Shield", { barrier: 35 }], ["Phylactery", { lastStand: 1 }]),
    branch("Flame", ["Ember", { burn: 7 }], "fireball", ["Pyromancy", { skill: 6 }], ["Heat Haze", { speed: 4 }], "staff2",
      ["Combustion", { blast: 40 }], ["Wildfire", { burn: 30 }]),
    branch("Frost", ["Rime", { chill: 4 }], "frostnova", ["Glacier", { power: 6 }], ["Snow Mantle", { armor: 4 }], "absolute",
      ["Permafrost", { chill: 14 }], ["Brittle", { execute: 45 }]),
    branch("Arcana", ["Deep Well", { mp: 12 }], "manawell", ["Economy", { thrift: 6 }], ["Attunement", { haste: 6 }], "blackhole",
      ["Echo Cast", { multishot: 1 }], ["Eternity", { cooldown: 25, regen: 2 }]),
  ],
  wanderer: [
    branch("Sword", ["Sword Drill", { power: 4 }], "sword0", "sword1", ["Parry", { armor: 4 }], "sword2",
      ["Swordmaster", { power: 18 }], ["Riposte", { thorns: 35 }]),
    branch("Spear", ["Spear Drill", { reach: 2 }], "spear0", "spear1", ["Stance", { slayer: 6 }], "spear2",
      ["Lancemaster", { slayer: 25 }], ["Outrange", { reach: 8 }]),
    branch("Axe", ["Axe Drill", { fury: 6 }], "axe0", "axe1", ["Muscle", { hp: 12 }], "axe2",
      ["Axemaster", { fury: 35 }], ["Cleave Through", { echo: 22 }]),
    branch("Daggers", ["Knife Drill", { crit: 3 }], "daggers0", "daggers1", ["Speed Drill", { speed: 4 }], "daggers2",
      ["Knifemaster", { crit: 15 }], ["Envenom", { venom: 25 }]),
    branch("Bow", ["Bow Drill", { haste: 4 }], "bow0", "bow1", ["Hawk Eye", { critDmg: 15 }], "bow2",
      ["Bowmaster", { multishot: 1 }], ["Deadeye", { execute: 40 }]),
    branch("Staff", ["Staff Drill", { mp: 8 }], "staff0", "staff1", ["Study", { skill: 6 }], "staff2",
      ["Spellmaster", { skill: 25 }], ["Flow", { regen: 2 }]),
    branch("Grit", ["Endurance", { hp: 10 }], "secondwind", ["Scholar", { wisdom: 6 }], ["Thrifty", { thrift: 6 }], "resolve",
      ["Survivor", { lastStand: 1 }], ["Jack of All", { power: 10, skill: 10, speed: 8 }]),
  ],
};

const RED = "#ff5b5b";
const ORANGE = "#ff8a45";
const GOLD = "#ffc54d";
const GREEN = "#6ee06a";
const CYAN = "#5fdcff";
const BLUE = "#6c9dff";
const PURPLE = "#c98bff";
const PINK = "#ff8fc8";
const SILVER = "#dcd6e8";

/** Branch colours, in order around the wheel, chosen to suit each theme. */
const COLORS: Record<ClassId, string[]> = {
  knight: [RED, GOLD, GREEN, BLUE, CYAN],
  lancer: [BLUE, GOLD, RED, PURPLE, GREEN],
  berserker: [RED, SILVER, ORANGE, GOLD, PINK],
  assassin: [PURPLE, GREEN, GOLD, CYAN, RED],
  ranger: [GREEN, CYAN, ORANGE, GOLD, PURPLE],
  mage: [BLUE, GOLD, ORANGE, CYAN, PURPLE],
  wanderer: [RED, BLUE, ORANGE, PURPLE, GREEN, CYAN, GOLD],
};

const cache = new Map<ClassId, Branch[]>();

export function treeFor(cls: ClassId): Branch[] {
  let tree = cache.get(cls);
  if (tree) return tree;
  tree = SPECS[cls].map((spec, index) => {
    const entries: Array<[NodeKey, Entry]> = [
      ["a", spec.entry], ["s", spec.skill], ["l", spec.left], ["r", spec.right], ["u", spec.ultimate], ["x", spec.x], ["y", spec.y],
    ];
    const nodes = entries.map(([key, entry]): TreeNode => {
      const base = { id: `${cls}.${index}.${key}`, branch: index, key, ...SHAPE[key] };
      if (typeof entry === "string") {
        const ability = ABILITIES[entry];
        return { ...base, name: ability.name, icon: ability.icon, skill: entry };
      }
      const [name, mods] = entry;
      return { ...base, name, mods, icon: MOD_ICON[Object.keys(mods)[0] as ModKey] };
    });
    return { name: spec.name, color: COLORS[cls][index], nodes };
  });
  cache.set(cls, tree);
  return tree;
}

export const allNodes = (cls: ClassId) => treeFor(cls).flatMap((b) => b.nodes);
export const nodeById = (cls: ClassId, id: string) => allNodes(cls).find((n) => n.id === id);
export const skillNode = (cls: ClassId, skill: string) => allNodes(cls).find((n) => n.skill === skill);

export type Ranks = Record<string, number>;

export const branchPoints = (b: Branch, ranks: Ranks) => b.nodes.reduce((sum, n) => sum + (ranks[n.id] ?? 0) * n.cost, 0);

/** Why the next rank cannot be bought yet, or null when it can. */
export function nodeLock(cls: ClassId, node: TreeNode, ranks: Ranks, points: number): string | null {
  if ((ranks[node.id] ?? 0) >= node.max) return "Mastered";
  const b = treeFor(cls)[node.branch];
  const parents = PARENTS[node.key].map((key) => b.nodes.find((n) => n.key === key)!);
  if (parents.length && !parents.some((p) => ranks[p.id])) return `Learn ${parents.map((p) => p.name).join(" or ")} first`;
  if (node.key === "u" && !ranks[node.id]) {
    const spent = branchPoints(b, ranks);
    if (spent < ULTIMATE_GATE) return `Put ${ULTIMATE_GATE - spent} more points in ${b.name}`;
  }
  if (points < node.cost) return "Not enough skill points";
  return null;
}
