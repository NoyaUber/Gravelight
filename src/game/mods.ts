/** Every passive bonus in the game speaks this one vocabulary: classes, tree nodes and temporary buffs. */

const percent = (label: string) => (v: number) => `+${v}% ${label}`;
const flat = (label: string) => (v: number) => `+${v} ${label}`;
const chance = (label: string) => (v: number) => `${v}% chance ${label}`;

export const MODS = {
  power: percent("weapon damage"),
  skill: percent("skill damage"),
  hp: flat("max health"),
  mp: flat("max mana"),
  regen: (v: number) => `+${v} mana per second`,
  haste: percent("attack speed"),
  speed: percent("movement speed"),
  crit: (v: number) => `+${v}% double-hit chance`,
  critDmg: percent("damage on double hits"),
  armor: (v: number) => `Take ${v}% less damage`,
  leech: (v: number) => `Heal ${v} health on each kill`,
  cooldown: (v: number) => `Skills recharge ${v}% faster`,
  thrift: (v: number) => `Skills cost ${v}% less mana`,
  reach: flat("weapon reach"),
  thorns: (v: number) => `Attackers take ${v}% of your skill damage back`,
  recovery: (v: number) => `Regain ${v} health per second`,
  dash: (v: number) => `Dash recharges ${v}% faster`,
  execute: percent("damage to badly hurt foes"),
  slayer: percent("damage to bosses and wardens"),
  fury: percent("damage below half health"),
  burn: chance("to set foes alight"),
  chill: chance("to freeze foes"),
  venom: chance("to poison foes"),
  daze: chance("to stun foes"),
  echo: chance("to strike twice"),
  blast: chance("that slain foes explode"),
  multishot: (v: number) => `Arrows and orbs: +${v} extra shot`,
  mend: (v: number) => `Using a skill heals ${v} health`,
  barrier: (v: number) => `Start each floor with a ${v}% health shield`,
  lastStand: () => "Survive one killing blow each floor",
  potion: percent("potion healing"),
  wisdom: percent("experience gained"),
} satisfies Record<string, (v: number) => string>;

export type ModKey = keyof typeof MODS;
export type Mods = Partial<Record<ModKey, number>>;

export const describeMods = (mods: Mods, times = 1) =>
  (Object.entries(mods) as Array<[ModKey, number]>).map(([key, value]) => MODS[key](value * times)).join(". ");

/** A small picture for each kind of bonus. */
export const MOD_ICON: Record<ModKey, string> = {
  power: "sword", skill: "orb", hp: "heart", mp: "orb", regen: "drop", haste: "clock", speed: "boot", crit: "eye",
  critDmg: "eye", armor: "shield", leech: "fang", cooldown: "clock", thrift: "drop", reach: "spear", thorns: "thorn",
  recovery: "heart", dash: "dash", execute: "skull", slayer: "crown", fury: "flame", burn: "flame", chill: "snow",
  venom: "skull", daze: "star", echo: "sword", blast: "flame", multishot: "bow", mend: "heart", barrier: "shield",
  lastStand: "crown", potion: "potion", wisdom: "star",
};
