import type { WeaponId } from "./weapons";

export const TILE = 16;
export const FLOORS_PER_DUNGEON = 5;
export const FINAL_FLOOR = 30;

export type MonsterKind =
  | "slime"
  | "bat"
  | "skeleton"
  | "cultist"
  | "gnasher"
  | "wraith"
  | "golem"
  | "spider"
  | "gullet"
  | "abbot"
  | "pharaoh"
  | "slagheart"
  | "widow"
  | "hollowking";

export interface MonsterDef {
  name: string;
  hp: number;
  dmg: number;
  speed: number;
  /** Collision radius in pixels. */
  r: number;
  xp: number;
  score: number;
  /** 0 = shoved around freely, 1 = immovable. */
  weight: number;
  ghost?: boolean;
  flying?: boolean;
}

export const MONSTERS: Record<MonsterKind, MonsterDef> = {
  slime: { name: "Slime", hp: 22, dmg: 8, speed: 34, r: 6, xp: 6, score: 20, weight: 0.1 },
  bat: { name: "Bat", hp: 13, dmg: 6, speed: 62, r: 5, xp: 5, score: 25, weight: 0, flying: true },
  skeleton: { name: "Skeleton", hp: 34, dmg: 12, speed: 38, r: 6, xp: 10, score: 40, weight: 0.3 },
  cultist: { name: "Cultist", hp: 26, dmg: 10, speed: 30, r: 6, xp: 12, score: 55, weight: 0.2 },
  gnasher: { name: "Gnasher", hp: 42, dmg: 15, speed: 32, r: 6, xp: 14, score: 65, weight: 0.4 },
  wraith: { name: "Wraith", hp: 32, dmg: 12, speed: 31, r: 6, xp: 14, score: 70, weight: 0.2, ghost: true, flying: true },
  golem: { name: "Golem", hp: 95, dmg: 24, speed: 21, r: 7, xp: 26, score: 120, weight: 0.85 },
  spider: { name: "Spider", hp: 28, dmg: 13, speed: 44, r: 6, xp: 13, score: 75, weight: 0.15 },
  gullet: { name: "Old Gullet", hp: 290, dmg: 14, speed: 30, r: 15, xp: 90, score: 1000, weight: 1 },
  abbot: { name: "The Bone Abbot", hp: 300, dmg: 15, speed: 26, r: 12, xp: 130, score: 2000, weight: 1 },
  pharaoh: { name: "The Gilded Pharaoh", hp: 330, dmg: 16, speed: 26, r: 12, xp: 150, score: 2800, weight: 1 },
  slagheart: { name: "Slagheart", hp: 380, dmg: 20, speed: 27, r: 16, xp: 180, score: 3500, weight: 1 },
  widow: { name: "The Frost Widow", hp: 370, dmg: 18, speed: 42, r: 15, xp: 220, score: 4600, weight: 1 },
  hollowking: { name: "The Hollow King", hp: 400, dmg: 20, speed: 32, r: 13, xp: 260, score: 6000, weight: 1, flying: true },
};

export interface DungeonTheme {
  name: string;
  /** One line shown on the floor card when the dungeon is entered. */
  tagline: string;
  boss: MonsterKind;
  variant: number;
  floor: string;
  floorAlt: string;
  floorDark: string;
  floorLight: string;
  wallTop: string;
  wallRim: string;
  brick: string;
  brickLight: string;
  brickDark: string;
  accent: string;
  accentDark: string;
  /** Tint of the darkness outside the torchlight. */
  gloom: string;
  /** Torch flame, from edge to core, and the colour it casts on the stone. */
  flame: [string, string];
  glow: string;
  /** Root note of the background music, in Hz. */
  root: number;
}

export const THEMES: DungeonTheme[] = [
  {
    name: "The Mossgrave",
    tagline: "Something wet is breathing down there.",
    boss: "gullet",
    variant: 0,
    floor: "#5b6655",
    floorAlt: "#55604f",
    floorDark: "#414b41",
    floorLight: "#6f7c65",
    wallTop: "#1d2524",
    wallRim: "#7c9170",
    brick: "#6f7f69",
    brickLight: "#93a582",
    brickDark: "#435049",
    accent: "#6f9c4a",
    accentDark: "#44703f",
    gloom: "12,18,20",
    flame: ["#cf3b40", "#f5cb5c"],
    glow: "255,142,58",
    root: 110,
  },
  {
    name: "The Drowned Cloister",
    tagline: "The choir never stopped. It only sank.",
    boss: "abbot",
    variant: 1,
    floor: "#48607a",
    floorAlt: "#435a72",
    floorDark: "#33465b",
    floorLight: "#5b7894",
    wallTop: "#141f2b",
    wallRim: "#6e99b3",
    brick: "#587a96",
    brickLight: "#7ca5bd",
    brickDark: "#35506a",
    accent: "#4fa3a8",
    accentDark: "#2f6f7c",
    gloom: "8,14,26",
    flame: ["#4384d3", "#a6f5ff"],
    glow: "70,170,255",
    root: 98,
  },
  {
    name: "The Gilded Tomb",
    tagline: "Everything here was buried twice.",
    boss: "pharaoh",
    variant: 4,
    floor: "#7a6748",
    floorAlt: "#736143",
    floorDark: "#594a35",
    floorLight: "#96805a",
    wallTop: "#231c14",
    wallRim: "#c29a58",
    brick: "#a07f4b",
    brickLight: "#cba763",
    brickDark: "#5f4a30",
    accent: "#f0c35a",
    accentDark: "#a87a34",
    gloom: "20,14,8",
    flame: ["#e8803a", "#ffe37d"],
    glow: "255,170,70",
    root: 92.5,
  },
  {
    name: "The Cinderworks",
    tagline: "The forges are lit, and nobody is stoking them.",
    boss: "slagheart",
    variant: 2,
    floor: "#6d4e49",
    floorAlt: "#664844",
    floorDark: "#4f3638",
    floorLight: "#866054",
    wallTop: "#241719",
    wallRim: "#ab6c50",
    brick: "#8a5547",
    brickLight: "#b67655",
    brickDark: "#553336",
    accent: "#e07a35",
    accentDark: "#93402c",
    gloom: "24,10,12",
    flame: ["#cf3b40", "#ffe37d"],
    glow: "255,112,40",
    root: 87.31,
  },
  {
    name: "The Rimevault",
    tagline: "The cold is patient, and it has eight legs.",
    boss: "widow",
    variant: 5,
    floor: "#5d7d8c",
    floorAlt: "#567584",
    floorDark: "#425c6b",
    floorLight: "#7da0ad",
    wallTop: "#15212b",
    wallRim: "#a9d6e2",
    brick: "#7fa9ba",
    brickLight: "#b9e0e8",
    brickDark: "#456777",
    accent: "#c9f3f5",
    accentDark: "#6fb0c4",
    gloom: "9,17,26",
    flame: ["#4384d3", "#dbfbf6"],
    glow: "120,205,255",
    root: 103.83,
  },
  {
    name: "The Pale Court",
    tagline: "Kneel, or be made to.",
    boss: "hollowking",
    variant: 3,
    floor: "#676080",
    floorAlt: "#615a79",
    floorDark: "#4b4561",
    floorLight: "#80779b",
    wallTop: "#1c1729",
    wallRim: "#a498c4",
    brick: "#8176a3",
    brickLight: "#aca0cb",
    brickDark: "#4d4469",
    accent: "#c4a2dc",
    accentDark: "#7d5fa3",
    gloom: "16,10,28",
    flame: ["#9c62cf", "#ff8df1"],
    glow: "196,110,255",
    root: 82.41,
  },
];

export const dungeonIndex = (floor: number) => Math.floor((floor - 1) / FLOORS_PER_DUNGEON);
export const themeFor = (floor: number) => THEMES[dungeonIndex(floor) % THEMES.length];
export const isBossFloor = (floor: number) => floor % FLOORS_PER_DUNGEON === 0;
export const floorInDungeon = (floor: number) => ((floor - 1) % FLOORS_PER_DUNGEON) + 1;

/** How monsters toughen with depth. */
export const hpScale = (floor: number) => 1 + 0.42 * (floor - 1) + 0.088 * (floor - 1) ** 2;
export const dmgScale = (floor: number) => 1 + 0.4 * (floor - 1) + 0.045 * (floor - 1) ** 2;
export const speedScale = (floor: number) => Math.min(1.5, 1 + 0.015 * (floor - 1));
export const xpScale = (floor: number) => 1 + 0.17 * (floor - 1);

export const xpForLevel = (level: number) => Math.round(24 + (level - 1) * 16 + (level - 1) ** 2 * 1.6);

/** Which creatures live on a floor, and how common each one is. */
export function spawnTable(floor: number): Array<[MonsterKind, number]> {
  const table: Array<[MonsterKind, number]> = [
    ["slime", Math.max(1.5, 7 - floor * 0.4)],
    ["bat", 3],
  ];
  if (floor >= 2) table.push(["skeleton", 4]);
  if (floor >= 4) table.push(["cultist", 2.4]);
  if (floor >= 6) table.push(["gnasher", 2.4]);
  if (floor >= 8) table.push(["wraith", 2.2]);
  if (floor >= 11) table.push(["spider", themeFor(floor).boss === "widow" ? 5 : 2.4]);
  if (floor >= 14) table.push(["golem", 1.6]);
  return table;
}

/* -------------------------------------------------------------- upgrades */

export type BoonId =
  | "might"
  | "vigor"
  | "haste"
  | "reach"
  | "arcana"
  | "leech"
  | "keen"
  | "guard"
  | "twinbolt"
  | "emberwake"
  | "orbit"
  | "m_sword"
  | "m_spear"
  | "m_axe"
  | "m_daggers"
  | "m_bow"
  | "m_staff";

export interface Boon {
  id: BoonId;
  name: string;
  icon: string;
  max: number;
  /** Describes exactly what the next rank does. */
  text: string;
  /** Only offered to heroes carrying this weapon. */
  weapon?: WeaponId;
}

export const BOONS: Boon[] = [
  { id: "might", name: "Heavy Hand", icon: "sword", max: 8, text: "Your weapons hit 18% harder." },
  { id: "vigor", name: "Thick Blood", icon: "heart", max: 8, text: "+25 max health, and heal 40 now." },
  { id: "haste", name: "Quick Feet", icon: "boot", max: 5, text: "Move 7% and attack 10% faster." },
  { id: "reach", name: "Long Arm", icon: "spear", max: 4, text: "Blades reach farther and sweep wider. Arrows and orbs fly farther." },
  { id: "arcana", name: "Kindled Mind", icon: "orb", max: 6, text: "+15 max mana, and firebolts burn 25% hotter." },
  { id: "leech", name: "Grave Thirst", icon: "fang", max: 4, text: "Heal 2 health for every kill." },
  { id: "keen", name: "Keen Eye", icon: "eye", max: 5, text: "+8% chance to strike for double damage." },
  { id: "guard", name: "Old Oak", icon: "shield", max: 5, text: "Take 8% less damage from everything." },
  { id: "twinbolt", name: "Split Flame", icon: "bolt", max: 3, text: "Firebolt throws one more bolt." },
  { id: "emberwake", name: "Emberwake", icon: "dash", max: 3, text: "Your dash leaves a trail of fire." },
  { id: "orbit", name: "Grave Lanterns", icon: "orb", max: 3, text: "One more ghostly light circles you and burns foes." },
  { id: "m_sword", weapon: "sword", name: "Whirlwind", icon: "sword", max: 2, text: "Full-circle swings: every third one, then every second." },
  { id: "m_spear", weapon: "spear", name: "Impaler", icon: "spear", max: 2, text: "Longer thrusts, and the tip bites even deeper." },
  { id: "m_axe", weapon: "axe", name: "Earthsplitter", icon: "axe", max: 2, text: "Each axe swing sends a shockwave around you." },
  { id: "m_daggers", weapon: "daggers", name: "Fan of Knives", icon: "daggers", max: 2, text: "Dashing with daggers flings knives in every direction." },
  { id: "m_bow", weapon: "bow", name: "Twin Nock", icon: "bow", max: 2, text: "A full draw looses one more arrow." },
  { id: "m_staff", weapon: "staff", name: "Resonance", icon: "staff", max: 2, text: "Orbs burst wider and harder." },
];
