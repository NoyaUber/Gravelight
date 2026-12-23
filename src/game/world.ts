import type { SfxName } from "./audio";
import {
  BOONS, MONSTERS, TILE, dmgScale, hpScale, spawnTable, speedScale, themeFor, xpForLevel, xpScale,
  type Boon, type BoonId, type MonsterKind,
} from "./config";
import { FLOOR, generateDungeon, makeRng, type Dungeon } from "./dungeon";
import type { Action } from "./input";
import { updateMonster } from "./monsters";
import { ABILITIES } from "./abilities";
import { CLASSES, type ClassId } from "./classes";
import type { ModKey, Mods } from "./mods";
import { POINTS_PER_LEVEL, STARTING_POINTS, STAT_MAX, defenseFactor, freshStats, pointsEarned, type StatId, type Stats } from "./skills";
import {
  SKILL_POINTS_AT_START, allNodes, nodeById, nodeLock, skillNode, skillPointsAtLevel, skillPointsEarned, type Ranks,
} from "./tree";
import { BOW_FULL, BOW_MIN, WEAPONS, type WeaponId } from "./weapons";

export interface Controls {
  move(): { x: number; y: number };
  held(action: Action): boolean;
  buffered(action: Action): boolean;
  consume(action: Action): void;
  mouseAim: { x: number; y: number } | null;
}

export interface HeroStats {
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  level: number;
  xp: number;
  weapon: number;
  armor: number;
  potions: number;
  boons: Partial<Record<BoonId, number>>;
  /** The two weapons carried, and which one is in hand. */
  loadout: Loadout;
  slot: 0 | 1;
  /** Unspent status points, and what has been bought so far. */
  points: number;
  stats: Stats;
  /** Which of the seven heroes this is. */
  cls: ClassId;
  /** Skill points are a separate purse, spent only in the skill tree. */
  sp: number;
  nodes: Ranks;
  /** Skills and ultimate chosen for the action buttons. */
  equipped: Array<string | null>;
  ult: string | null;
}

export type Loadout = [WeaponId, WeaponId];

export interface RunStats {
  score: number;
  kills: number;
  bestCombo: number;
  time: number;
}

export interface Hero extends HeroStats {
  x: number;
  y: number;
  faceX: number;
  faceY: number;
  dir: "front" | "back" | "left" | "right";
  moving: boolean;
  walk: number;
  /** The attack in progress: time left, direction and shape. */
  atkT: number;
  atkDur: number;
  atkCd: number;
  atkId: number;
  atkSide: 1 | -1;
  atkAngle: number;
  atkArc: number;
  atkReach: number;
  atkStyle: "sweep" | "thrust" | "cast";
  /** Seconds the bow has been drawn, or -1. */
  drawT: number;
  /** Sword swings so far, for the whirlwind. */
  swings: number;
  swapCd: number;
  dashT: number;
  dashCd: number;
  dashX: number;
  dashY: number;
  boltCd: number;
  potionCd: number;
  invuln: number;
  hurt: number;
  orbit: number;
  dead: boolean;
  /** Seconds until each skill can be used again, by skill id. */
  cds: Record<string, number>;
  /** Temporary blessings from skills. */
  buffs: Array<{ t: number; mods: Mods; color: string }>;
  blades: { t: number; count: number; dmg: number; r: number; color: string } | null;
  /** Whether the once-a-floor escape from death is used up. */
  stood: boolean;
  guardT: number;
  rageT: number;
  ragePower: number;
  spinT: number;
  spinPower: number;
  ward: number;
  wardT: number;
  /** Height above the floor during a leap. */
  z: number;
  rush: { t: number; dx: number; dy: number; dmg: number; stun: number; hit: Set<number> } | null;
  leap: { t: number; dur: number; from: { x: number; y: number }; to: { x: number; y: number } } | null;
}

export interface Monster {
  id: number;
  kind: MonsterKind;
  x: number;
  y: number;
  /** Knockback velocity, decays on its own. */
  kx: number;
  ky: number;
  hp: number;
  maxHp: number;
  dmg: number;
  speed: number;
  r: number;
  state: "sleep" | "chase" | "windup" | "strike" | "recover";
  t: number;
  cd: number;
  dx: number;
  dy: number;
  /** Which attack a boss is currently performing. */
  move: number;
  moveCount: number;
  phase: number;
  /** Health thresholds at which a boss has already called for help. */
  summons: number;
  /** Shots fired so far in the current boss attack. */
  volley: number;
  flash: number;
  hitBy: number;
  orbitCd: number;
  fireCd: number;
  anim: number;
  elite: boolean;
  boss: boolean;
  summoned: boolean;
  z: number;
  stun: number;
  /** Seconds left of moving at half speed, and of being encased in ice. */
  slow: number;
  ice: number;
  /** Poison damage per second, and how long it lasts. */
  poison: number;
  poisonT: number;
  burn: number;
  burnT: number;
  dead: boolean;
}

export interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  foe: boolean;
  life: number;
  kind: "fire" | "orb" | "bone" | "glob" | "ember" | "arrow" | "arcane" | "knife" | "ice" | "crescent" | "lance" | "axe" | "venom" | "frost";
  /** Foes it can still pass through, and those already struck. */
  pierce?: number;
  hits?: number[];
  push?: number;
  crit?: number;
  /** Blast radius and damage share for bursting orbs. */
  splash?: number;
  splashShare?: number;
  freeze?: number;
  poison?: number;
  burn?: number;
  stun?: number;
  /** Seconds until a thrown axe turns for home. */
  turn?: number;
}

/** A patch of ground, or a familiar, that keeps acting for a while. */
export interface Field {
  x: number;
  y: number;
  r: number;
  t: number;
  dur: number;
  every: number;
  next: number;
  dmg: number;
  color: string;
  pull?: number;
  follow?: boolean;
  stun?: number;
  freeze?: number;
  burn?: number;
  poison?: number;
  heal?: number;
  mana?: number;
  /** Set for turrets: what they fire. */
  shoot?: Shot["kind"];
}

/** Short-lived pictures drawn for skills. */
export interface Fx {
  kind: "lightning" | "meteor" | "arrowfall" | "slash" | "pillar" | "thunder" | "lancefall" | "beam";
  x: number;
  y: number;
  t: number;
  dur: number;
  points?: Array<{ x: number; y: number }>;
  r?: number;
  angle?: number;
}

/** A slain monster, kept briefly so it can come apart on screen. */
export interface Corpse {
  kind: MonsterKind;
  x: number;
  y: number;
  t: number;
  boss: boolean;
  flip: boolean;
}

interface Blow {
  dx?: number;
  dy?: number;
  push?: number;
  melee?: boolean;
  crit?: number;
  stagger?: boolean;
  stun?: number;
  freeze?: number;
  burn?: number;
  poison?: number;
  /** A follow-up hit, which cannot itself trigger another. */
  echoed?: boolean;
}

export interface Zone {
  x: number;
  y: number;
  r: number;
  t: number;
  dur: number;
  dmg: number;
  kind: "warn" | "fire" | "wake";
}

export interface Pickup {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: "gem" | "coin" | "heart" | "potion" | "key";
  value: number;
  t: number;
  taken: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  gravity: number;
}

export interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  t: number;
  big: boolean;
  /** Damage shown so far on one monster, so quick hits add up in a single number. */
  owner?: number;
  sum?: number;
}

export type GameEvent =
  | { type: "sfx"; name: SfxName }
  | { type: "toast"; text: string; tone: "good" | "warn" | "gold" }
  | { type: "cleared"; bonus: number; thorough: boolean }
  | { type: "armory" }
  | { type: "died" };

export const COMBO_WINDOW = 4.5;
export const DASH_COOLDOWN = 0.85;
export const BOLT_COST = 14;
export const MAX_POTIONS = 5;
export const CORPSE_TIME = 0.45;

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

export function newHeroStats(cls: ClassId = "knight", choice: Loadout = ["sword", "bow"]): HeroStats {
  const def = CLASSES[cls];
  // Only the Wanderer picks; everyone else holds their own weapon.
  const loadout: Loadout = def.weapon ? [def.weapon, def.weapon] : [...choice];
  return {
    hp: def.hp, maxHp: def.hp, mp: def.mp, maxMp: def.mp, level: 1, xp: 0, weapon: 0, armor: 0, potions: 2, boons: {},
    loadout, slot: 0, points: STARTING_POINTS, stats: freshStats(), cls,
    sp: SKILL_POINTS_AT_START, nodes: {}, equipped: [null, null, null], ult: null,
  };
}

export class World {
  readonly floor: number;
  readonly seed: number;
  readonly dungeon: Dungeon;
  readonly hero: Hero;
  readonly run: RunStats;
  monsters: Monster[] = [];
  shots: Shot[] = [];
  zones: Zone[] = [];
  pickups: Pickup[] = [];
  particles: Particle[] = [];
  texts: FloatText[] = [];
  corpses: Corpse[] = [];
  waves: Array<{ x: number; y: number; r: number; t: number; color?: string }> = [];
  fx: Fx[] = [];
  /** Where the mouse is aiming, as an offset from the hero. */
  pointer: { x: number; y: number } | null = null;
  private tasks: Array<{ t: number; run: () => void }> = [];
  fields: Field[] = [];
  private modCache: Mods = {};
  events: GameEvent[] = [];
  openedChests = new Set<number>();
  urns: Array<{ x: number; y: number }>;
  boss: Monster | null = null;
  hasKey = false;
  stairsOpen = false;
  cleared = false;
  bossAwake = false;
  combo = 0;
  comboT = 0;
  time = 0;
  shake = 0;
  /** Brief freeze on impact that gives hits their weight. */
  hitStop = 0;
  pendingLevels = 0;
  total = 0;
  slain = 0;
  /** Distance in tiles from the hero, used by monsters to path around walls. */
  flow: Int16Array;
  private flowKey = -1;
  private seenKey = -1;
  private nextId = 1;
  private deniedT = 0;
  private urnPush = 0;
  private rackArmed = true;

  constructor(floor: number, seed: number, hero: HeroStats, run: RunStats) {
    this.floor = floor;
    this.seed = seed;
    this.run = run;
    this.dungeon = generateDungeon(floor, seed);
    this.flow = new Int16Array(this.dungeon.tiles.length).fill(-1);
    this.urns = [...this.dungeon.urns];
    this.hero = {
      ...hero,
      boons: { ...hero.boons },
      loadout: [...hero.loadout],
      x: this.dungeon.start.cx * TILE + 8,
      y: this.dungeon.start.cy * TILE + 8,
      faceX: 0,
      faceY: 1,
      dir: "front",
      moving: false,
      walk: 0,
      atkT: 0,
      atkDur: 0.2,
      atkCd: 0,
      atkId: 0,
      atkSide: 1,
      atkAngle: 0,
      atkArc: 1,
      atkReach: 24,
      atkStyle: "sweep",
      drawT: -1,
      swings: 0,
      swapCd: 0,
      stats: { ...hero.stats },
      nodes: { ...hero.nodes },
      equipped: [...hero.equipped],
      cds: {},
      buffs: [],
      blades: null,
      stood: false,
      guardT: 0,
      rageT: 0,
      ragePower: 0,
      spinT: 0,
      spinPower: 1,
      ward: 0,
      wardT: 0,
      z: 0,
      rush: null,
      leap: null,
      dashT: 0,
      dashCd: 0,
      dashX: 0,
      dashY: 0,
      boltCd: 0,
      potionCd: 0,
      invuln: 1,
      hurt: 0,
      orbit: 0,
      dead: false,
    };
    this.populate();
    this.reveal();
    this.refreshMods();
    const barrier = this.mod("barrier");
    if (barrier) {
      this.hero.ward = Math.round((this.hero.maxHp * barrier) / 100);
      this.hero.wardT = 999;
    }
  }

  /* --------------------------------------------------------------- setup */

  private populate() {
    const rng = makeRng(this.seed ^ 0x5bd1e995);
    const table = spawnTable(this.floor);
    const weight = table.reduce((sum, [, w]) => sum + w, 0);
    const pick = (): MonsterKind => {
      let roll = rng() * weight;
      for (const [kind, w] of table) if ((roll -= w) <= 0) return kind;
      return table[0][0];
    };
    for (const room of this.dungeon.rooms) {
      if (room.role === "start") continue;
      if (room.role === "boss") {
        this.boss = this.spawn(themeFor(this.floor).boss, room.cx * TILE + 8, room.cy * TILE + 8);
        continue;
      }
      const base = 2 + this.floor * 0.15 + rng() * 1.6 + (room.role === "treasure" ? 1 : 0);
      const count = Math.min(8, Math.round(room.role === "warden" ? base * 0.7 : base));
      for (let i = 0; i < count; i++) {
        const spot = this.openSpot(room.x, room.y, room.w, room.h, rng);
        if (spot) this.spawn(pick(), spot.x, spot.y);
      }
      if (room.role === "warden") {
        const strong = table.filter(([kind]) => kind !== "bat");
        const kind = strong[Math.floor(rng() * strong.length)][0];
        const warden = this.spawn(kind, room.cx * TILE + 8, room.cy * TILE + 8);
        warden.elite = true;
        warden.hp = warden.maxHp = Math.round(warden.maxHp * (kind === "golem" ? 1.9 : 3));
        warden.dmg = Math.round(warden.dmg * 1.2);
      }
    }
    this.total = this.monsters.length;
  }

  private openSpot(rx: number, ry: number, rw: number, rh: number, rng: () => number) {
    for (let i = 0; i < 20; i++) {
      const x = rx + Math.floor(rng() * rw);
      const y = ry + Math.floor(rng() * rh);
      if (this.isFloor(x, y)) return { x: x * TILE + 8, y: y * TILE + 8 };
    }
    return null;
  }

  spawn(kind: MonsterKind, x: number, y: number, summoned = false): Monster {
    const def = MONSTERS[kind];
    const boss = kind === themeFor(this.floor).boss;
    // Bosses keep their own pace; the first lap already escalates through them.
    const hp = Math.round(def.hp * hpScale(this.floor));
    const monster: Monster = {
      id: this.nextId++,
      kind, x, y,
      kx: 0, ky: 0,
      hp, maxHp: hp,
      dmg: Math.round(def.dmg * dmgScale(this.floor)),
      speed: def.speed * speedScale(this.floor),
      r: def.r,
      state: summoned ? "chase" : "sleep",
      t: Math.random() * 0.6,
      cd: 0.8 + Math.random() * 1.4,
      dx: 0, dy: 1,
      move: 0, moveCount: 0, phase: 0, summons: 0, volley: 0,
      flash: 0, hitBy: -1, orbitCd: 0, fireCd: 0,
      anim: Math.random() * 10,
      elite: false, boss, summoned,
      z: 0,
      stun: 0, slow: 0, ice: 0, poison: 0, poisonT: 0, burn: 0, burnT: 0,
      dead: false,
    };
    this.monsters.push(monster);
    if (summoned) this.puff(x, y, themeFor(this.floor).accent, 10);
    return monster;
  }

  /* ------------------------------------------------------------- queries */

  isFloor(tx: number, ty: number) {
    const { w, h, tiles } = this.dungeon;
    return tx >= 0 && ty >= 0 && tx < w && ty < h && tiles[ty * w + tx] === FLOOR;
  }

  blocked(x: number, y: number, half: number) {
    const x0 = Math.floor((x - half) / TILE);
    const x1 = Math.floor((x + half - 0.01) / TILE);
    const y0 = Math.floor((y - half) / TILE);
    const y1 = Math.floor((y + half - 0.01) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (!this.isFloor(tx, ty)) return true;
    return false;
  }

  /**
   * Moves a body, sliding along walls and easing it around corners it only
   * just catches. Returns true if it was stopped on either axis.
   */
  slide(body: { x: number; y: number }, dx: number, dy: number, half: number): boolean {
    let hit = false;
    // Substep so nothing fast can tunnel through a wall.
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6));
    const sx = dx / steps;
    const sy = dy / steps;
    for (let i = 0; i < steps; i++) {
      if (!this.blocked(body.x + sx, body.y, half)) body.x += sx;
      else {
        hit = true;
        if (Math.abs(sy) < Math.abs(sx) * 0.6) this.nudge(body, sx, 0, half);
      }
      if (!this.blocked(body.x, body.y + sy, half)) body.y += sy;
      else {
        hit = true;
        if (Math.abs(sx) < Math.abs(sy) * 0.6) this.nudge(body, 0, sy, half);
      }
    }
    return hit;
  }

  /** Steps sideways when that would clear a corner within a few pixels. */
  private nudge(body: { x: number; y: number }, sx: number, sy: number, half: number) {
    const step = Math.min(1.2, Math.abs(sx) + Math.abs(sy));
    for (let off = 1; off <= half + 2; off++) {
      for (const side of [-1, 1]) {
        const ox = sy ? off * side : 0;
        const oy = sx ? off * side : 0;
        if (this.blocked(body.x + ox + sx, body.y + oy + sy, half) || this.blocked(body.x + ox, body.y + oy, half)) continue;
        const nx = body.x + (sy ? step * side : 0);
        const ny = body.y + (sx ? step * side : 0);
        if (!this.blocked(nx, ny, half)) {
          body.x = nx;
          body.y = ny;
        }
        return;
      }
    }
  }

  canSee(ax: number, ay: number, bx: number, by: number) {
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 4);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (!this.isFloor(Math.floor((ax + (bx - ax) * t) / TILE), Math.floor((ay + (by - ay) * t) / TILE))) return false;
    }
    return true;
  }

  boon(id: BoonId) {
    return this.hero.boons[id] ?? 0;
  }

  get multiplier() {
    return 1 + Math.min(4, Math.floor(this.combo / 4));
  }

  /** The weapon currently in hand. */
  get weapon(): WeaponId {
    return this.hero.loadout[this.hero.slot];
  }

  /** Recomputes the passive bonuses: the class knack, learned nodes and live buffs. */
  refreshMods() {
    const total: Mods = {};
    const add = (mods: Mods, times: number) => {
      for (const [key, value] of Object.entries(mods)) total[key as ModKey] = (total[key as ModKey] ?? 0) + value * times;
    };
    add(CLASSES[this.hero.cls].mods, 1);
    for (const node of allNodes(this.hero.cls)) if (node.mods && this.hero.nodes[node.id]) add(node.mods, this.hero.nodes[node.id]);
    for (const b of this.hero.buffs) add(b.mods, 1);
    this.modCache = total;
  }

  mod(key: ModKey) {
    return this.modCache[key] ?? 0;
  }

  addBuff(seconds: number, mods: Mods, color: string) {
    this.hero.buffs.push({ t: seconds, mods, color });
    this.refreshMods();
  }

  private get gear() {
    const rage = this.hero.rageT > 0 ? 1 + this.hero.ragePower : 1;
    const fury = this.hero.hp < this.hero.maxHp * 0.5 ? 1 + this.mod("fury") / 100 : 1;
    const { level, weapon, stats } = this.hero;
    return (10 + 1.7 * (level - 1) + weapon * 4.5) * (1 + 0.18 * this.boon("might")) * (1 + 0.04 * stats.str) * rage * fury;
  }

  /** Base damage of a blow, before the weapon's own weight. */
  get power() {
    return this.gear * (1 + this.mod("power") / 100);
  }

  /** Base damage of a skill: weapon strength, sharpened by intellect. */
  get skillPower() {
    return this.gear * (1 + 0.04 * this.hero.stats.int) * (1 + this.mod("skill") / 100);
  }

  get boltDamage() {
    const { level, weapon } = this.hero;
    return (13 + 1.9 * (level - 1) + weapon * 2.5) * (1 + 0.25 * this.boon("arcana")) * (1 + 0.04 * this.hero.stats.int) * (1 + this.mod("skill") / 100);
  }

  get haste() {
    return (1 + this.boon("haste") * 0.1) * (1 + 0.015 * this.hero.stats.agi) * (1 + this.mod("haste") / 100) * (this.hero.rageT > 0 ? 1.4 : 1);
  }

  get reach() {
    const def = WEAPONS[this.weapon];
    const bonus = this.boon("reach");
    if (def.style === "draw" || def.style === "cast") return def.reach + bonus * 18 + this.mod("reach") * 4;
    return def.reach + bonus * 4 + this.mod("reach") + (this.weapon === "spear" ? this.boon("m_spear") * 7 : 0);
  }

  /** Half the width of the swing, in radians. */
  get arc() {
    return Math.min(Math.PI, WEAPONS[this.weapon].arc + this.boon("reach") * 0.14);
  }

  /** Where the hero should head next, for the edge-of-screen marker. */
  get objective(): { x: number; y: number; kind: "warden" | "key" | "stairs" | "boss" } | null {
    if (this.stairsOpen || this.hasKey) {
      const { x, y } = this.dungeon.stairs;
      return { x: x * TILE + 8, y: y * TILE + 8, kind: "stairs" };
    }
    if (this.boss && !this.boss.dead) return { x: this.boss.x, y: this.boss.y, kind: "boss" };
    const key = this.pickups.find((p) => p.kind === "key" && !p.taken);
    if (key) return { x: key.x, y: key.y, kind: "key" };
    const warden = this.monsters.find((m) => m.elite && !m.dead);
    return warden ? { x: warden.x, y: warden.y, kind: "warden" } : null;
  }

  /** Ordinary monsters think and strike faster the deeper you go. */
  get tempo() {
    return Math.min(1.5, 1 + 0.018 * (this.floor - 1));
  }

  spikesUp(phase: number) {
    return (this.time + phase) % 3 > 1.9;
  }

  /* ------------------------------------------------------------- effects */

  sfx(name: SfxName) {
    this.events.push({ type: "sfx", name });
  }

  toast(text: string, tone: "good" | "warn" | "gold" = "good") {
    this.events.push({ type: "toast", text, tone });
  }

  puff(x: number, y: number, color: string, count: number, speed = 55) {
    if (this.particles.length > 260) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.8);
      const life = 0.25 + Math.random() * 0.4;
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 12, life, max: life, color,
        size: Math.random() < 0.35 ? 2 : 1, gravity: 90,
      });
    }
  }

  float(x: number, y: number, text: string, color: string, big = false) {
    // Step around any number that only just appeared in the same place.
    const crowd = this.texts.filter((t) => t.t < 0.3 && Math.abs(t.x - x) < 16 && Math.abs(t.y - y) < 8).length;
    const side = crowd % 2 ? 1 : -1;
    this.texts.push({ x: x + side * Math.ceil(crowd / 2) * 13, y: y - (crowd % 3) * 3, text, color, t: 0, big });
  }

  drop(kind: Pickup["kind"], x: number, y: number, value: number, spread = 40) {
    const a = Math.random() * Math.PI * 2;
    const v = spread * (0.4 + Math.random() * 0.6);
    this.pickups.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind, value, t: 0, taken: false });
  }

  addScore(points: number) {
    this.run.score += Math.round(points);
  }

  /* -------------------------------------------------------------- update */

  update(dt: number, controls: Controls) {
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      return;
    }
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 14);
    if (!this.hero.dead && !this.cleared) {
      this.run.time += dt;
      this.runTasks(dt);
      this.updateHero(dt, controls);
      this.updatePowers(dt);
      this.updateFlow();
      this.reveal();
    }
    for (const m of this.monsters) this.stepMonster(m, dt);
    this.separate(dt);
    this.updateShots(dt);
    this.updateZones(dt);
    this.updatePickups(dt);
    this.updateEffects(dt);
    this.monsters = this.monsters.filter((m) => !m.dead);
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
  }

  private updateHero(dt: number, controls: Controls) {
    const h = this.hero;
    const haste = this.boon("haste");
    for (const key of ["atkCd", "dashCd", "boltCd", "potionCd", "swapCd", "invuln", "hurt", "guardT", "rageT", "spinT", "wardT"] as const) h[key] = Math.max(0, h[key] - dt);
    h.mp = Math.min(h.maxMp, h.mp + dt * (2.6 + this.boon("arcana") * 0.5 + this.mod("regen")));
    if (this.mod("recovery")) h.hp = Math.min(h.maxHp, h.hp + this.mod("recovery") * dt);
    h.orbit += dt * 2.6;
    for (const id of Object.keys(h.cds)) h.cds[id] = Math.max(0, h.cds[id] - dt);
    if (h.wardT <= 0) h.ward = 0;
    this.pointer = controls.mouseAim;

    if (h.leap) {
      const { from, to, dur } = h.leap;
      h.leap.t += dt;
      const k = Math.min(1, h.leap.t / dur);
      h.x = from.x + (to.x - from.x) * k;
      h.y = from.y + (to.y - from.y) * k;
      h.z = Math.sin(k * Math.PI) * 46;
      if (k >= 1) {
        h.leap = null;
        h.z = 0;
      }
      return;
    }

    if (controls.buffered("swap") && h.spinT <= 0) {
      controls.consume("swap");
      this.swapWeapon();
    }
    (["skill1", "skill2", "skill3", "ultimate"] as const).forEach((action, i) => {
      if (!controls.buffered(action)) return;
      controls.consume(action);
      this.useSkill(i);
    });

    const def = WEAPONS[this.weapon];
    const attacking = h.atkT > 0 || h.drawT >= 0;
    const move = controls.move();
    const pushing = Math.hypot(move.x, move.y);
    h.moving = pushing > 0.15;
    if (h.moving && !attacking) this.turnTo(move.x, move.y);

    if (h.rush) {
      const { rush } = h;
      rush.t -= dt;
      this.slide(h, rush.dx * 400 * dt, rush.dy * 400 * dt, 5);
      this.puff(h.x, h.y + 4, "#f4ecd8", 1, 20);
      for (const m of this.monsters) {
        if (m.dead || rush.hit.has(m.id) || Math.hypot(m.x - h.x, m.y - h.y) > m.r + 13) continue;
        rush.hit.add(m.id);
        this.hurtMonster(m, rush.dmg, { dx: m.x - h.x, dy: m.y - h.y, push: 130, melee: true, stun: rush.stun });
      }
      if (rush.t <= 0) h.rush = null;
    } else if (h.dashT > 0) {
      h.dashT -= dt;
      this.slide(h, h.dashX * 265 * dt, h.dashY * 265 * dt, 5);
      if (this.boon("emberwake") && Math.random() < dt * 30) {
        this.zones.push({ x: h.x, y: h.y + 3, r: 8, t: 0, dur: 1.1 + this.boon("emberwake") * 0.4, dmg: this.boltDamage * 0.35 * this.boon("emberwake"), kind: "wake" });
      }
      if (Math.random() < 0.6) this.puff(h.x, h.y + 5, "#c8c4bd", 1, 14);
    } else {
      const speed = 82 * (1 + haste * 0.07 + def.agility * 0.08 + h.stats.agi * 0.012 + this.mod("speed") / 100) * (h.spinT > 0 ? 1.15 : attacking ? def.moveFactor : 1);
      if (h.moving) {
        this.slide(h, move.x * speed * dt, move.y * speed * dt, 5);
        h.walk += dt * 9 * Math.min(1, pushing + 0.2);
      } else {
        h.walk = 0;
      }
      if (controls.buffered("dash") && h.dashCd <= 0) {
        controls.consume("dash");
        // Dash where you are steering, even while aiming somewhere else.
        h.dashX = h.moving ? move.x / pushing : h.faceX;
        h.dashY = h.moving ? move.y / pushing : h.faceY;
        h.dashT = 0.17;
        h.dashCd = DASH_COOLDOWN * (1 - def.agility * 0.35) * (1 - Math.min(0.7, this.mod("dash") / 100));
        h.invuln = Math.max(h.invuln, 0.27);
        h.drawT = -1;
        if (this.weapon === "daggers" && this.boon("m_daggers")) this.fanKnives(this.boon("m_daggers"));
        this.sfx("dash");
      }
    }

    this.updateAttack(dt, controls);

    if (controls.buffered("bolt") && h.boltCd <= 0) {
      controls.consume("bolt");
      if (h.mp >= BOLT_COST) {
        h.mp -= BOLT_COST;
        h.boltCd = 0.32;
        this.aim(150, controls.mouseAim);
        const bolts = 1 + this.boon("twinbolt");
        const base = Math.atan2(h.faceY, h.faceX);
        for (let i = 0; i < bolts; i++) {
          const a = base + (i - (bolts - 1) / 2) * 0.24;
          this.shots.push({
            x: h.x + Math.cos(a) * 8, y: h.y - 2 + Math.sin(a) * 8, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190,
            r: 4, dmg: this.boltDamage, foe: false, life: 1.1, kind: "fire",
          });
        }
        this.sfx("bolt");
      } else {
        this.float(h.x, h.y - 14, "NO MANA", "#84dbe2");
        this.sfx("denied");
      }
    }

    if (controls.buffered("potion") && h.potionCd <= 0) {
      controls.consume("potion");
      if (h.potions > 0 && h.hp < h.maxHp) {
        h.potions--;
        h.potionCd = 0.6;
        this.heal(h.maxHp * 0.45 * (1 + this.mod("potion") / 100));
        this.puff(h.x, h.y, "#ff5b49", 14);
        this.sfx("heal");
      } else {
        this.float(h.x, h.y - 14, h.potions > 0 ? "FULL" : "NO POTION", "#c8c4bd");
        this.sfx("denied");
      }
    }

    const lanterns = this.boon("orbit");
    for (let i = 0; i < lanterns; i++) {
      const { x, y } = this.lantern(i);
      for (const m of this.monsters) {
        if (m.dead || m.orbitCd > 0 || Math.hypot(m.x - x, m.y - y) > m.r + 5) continue;
        m.orbitCd = 0.55;
        this.hurtMonster(m, this.boltDamage * 0.45, { dx: x - h.x, dy: y - h.y, push: 30 });
      }
    }

    this.touchProps(dt);
  }

  lantern(i: number) {
    const a = this.hero.orbit + (i / this.boon("orbit")) * Math.PI * 2;
    return { x: this.hero.x + Math.cos(a) * 27, y: this.hero.y - 2 + Math.sin(a) * 23 };
  }

  turnTo(x: number, y: number) {
    const h = this.hero;
    const length = Math.hypot(x, y) || 1;
    h.faceX = x / length;
    h.faceY = y / length;
    // Prefer the side view on diagonals; it reads better than front or back.
    if (Math.abs(h.faceX) >= Math.abs(h.faceY) * 0.9) h.dir = h.faceX < 0 ? "left" : "right";
    else h.dir = h.faceY < 0 ? "back" : "front";
  }

  /** Turns the hero toward the pointer, or toward the nearest foe worth hitting. */
  aim(range: number, mouse: { x: number; y: number } | null, ranged = false) {
    const h = this.hero;
    let ax = h.faceX;
    let ay = h.faceY;
    if (mouse) {
      ax = mouse.x;
      ay = mouse.y;
    } else {
      let best = Infinity;
      for (const m of this.monsters) {
        const dx = m.x - h.x;
        const dy = m.y - h.y;
        const d = Math.hypot(dx, dy) - m.r;
        if (m.dead || d > range) continue;
        // Blades favour what you face; shots simply pick the closest threat.
        const facing = (dx * h.faceX + dy * h.faceY) / (Math.hypot(dx, dy) || 1);
        const cost = d - facing * (ranged ? 18 : range * 0.35) + (m.state === "sleep" ? 30 : 0);
        if (cost < best && this.canSee(h.x, h.y, m.x, m.y)) {
          best = cost;
          ax = dx;
          ay = dy;
        }
      }
    }
    this.turnTo(ax, ay);
  }

  private updateAttack(dt: number, controls: Controls) {
    const h = this.hero;
    const def = WEAPONS[this.weapon];
    if (h.atkT > 0) {
      h.atkT -= dt;
      if (h.atkStyle !== "cast") this.meleeHits();
    }
    if (h.spinT > 0) {
      // Blade Storm: one full circle after another until it runs out.
      if (h.atkT <= 0) {
        h.atkStyle = "sweep";
        h.atkDur = 0.16;
        h.atkT = 0.16;
        h.atkId++;
        h.atkArc = Math.PI;
        h.atkReach = 42;
        h.atkAngle += 0.9;
        this.sfx("swing");
      }
      return;
    }
    if (h.dashT > 0 || h.rush) return;
    const wants = controls.buffered("attack") || controls.held("attack");

    if (def.style === "draw") {
      if (h.drawT < 0) {
        if (wants && h.atkCd <= 0) {
          controls.consume("attack");
          h.drawT = 0;
          this.sfx("draw");
        }
        return;
      }
      h.drawT += dt * this.haste;
      this.aim(this.reach, controls.mouseAim, true);
      // Let go for a quick shot, or keep holding to loose at full strength.
      if (h.drawT >= BOW_FULL || (h.drawT >= BOW_MIN && !controls.held("attack"))) this.loose(Math.min(1, h.drawT / BOW_FULL));
      return;
    }

    if (!wants || h.atkCd > 0) return;
    controls.consume("attack");
    if (def.style === "cast") {
      this.aim(this.reach, controls.mouseAim, true);
      this.castOrb();
    } else {
      this.aim(this.reach + 26, controls.mouseAim);
      this.strike();
    }
  }

  private strike() {
    const h = this.hero;
    const weapon = this.weapon;
    const def = WEAPONS[weapon];
    h.atkStyle = def.style === "thrust" ? "thrust" : "sweep";
    h.atkDur = def.swing;
    h.atkT = def.swing;
    h.atkCd = def.cooldown / this.haste;
    h.atkId++;
    h.atkSide = h.atkSide === 1 ? -1 : 1;
    h.atkAngle = Math.atan2(h.faceY, h.faceX);
    h.atkReach = this.reach;
    h.atkArc = this.arc;
    const whirl = this.boon("m_sword");
    if (weapon === "sword" && whirl && ++h.swings % (4 - whirl) === 0) h.atkArc = Math.PI;
    const quake = this.boon("m_axe");
    if (weapon === "axe" && quake) this.shockwave(h.atkReach + 6 + quake * 9, this.power * (0.3 + quake * 0.2));
    // A small step into the blow keeps blades useful against backing foes.
    this.slide(h, h.faceX * def.lunge, h.faceY * def.lunge, 5);
    this.sfx(def.sfx);
  }

  private loose(draw: number) {
    const h = this.hero;
    const def = WEAPONS.bow;
    const full = draw >= 0.999;
    h.drawT = -1;
    h.atkCd = def.cooldown / this.haste;
    const arrows = 1 + (full ? this.boon("m_bow") : 0) + this.mod("multishot");
    const base = Math.atan2(h.faceY, h.faceX);
    const speed = 210 + draw * 130 + this.boon("reach") * 14;
    for (let i = 0; i < arrows; i++) {
      const a = base + (i - (arrows - 1) / 2) * 0.14;
      this.shots.push({
        x: h.x + Math.cos(a) * 8, y: h.y - 2 + Math.sin(a) * 8, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        r: 3.5, dmg: this.power * def.damage * (0.22 + 0.78 * draw * draw), foe: false, life: this.reach / speed,
        kind: "arrow", pierce: full ? 1 : 0, push: 50 + draw * def.push, crit: def.crit,
      });
    }
    this.sfx("shoot");
  }

  private castOrb() {
    const h = this.hero;
    const def = WEAPONS.staff;
    h.atkStyle = "cast";
    h.atkDur = def.swing;
    h.atkT = def.swing;
    h.atkCd = def.cooldown / this.haste;
    h.atkAngle = Math.atan2(h.faceY, h.faceX);
    const speed = 150 + this.boon("reach") * 14;
    const burst = this.boon("m_staff");
    const orbs = 1 + this.mod("multishot");
    for (let i = 0; i < orbs; i++) {
      const a = h.atkAngle + (i - (orbs - 1) / 2) * 0.3;
      this.shots.push({
        x: h.x + Math.cos(a) * 10, y: h.y - 2 + Math.sin(a) * 10, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        r: 4, dmg: this.power * def.damage, foe: false, life: this.reach / speed, kind: "arcane",
        push: def.push, splash: 18 + burst * 9, splashShare: 0.4 + burst * 0.2,
      });
    }
    this.sfx(def.sfx);
  }

  private fanKnives(rank: number) {
    const h = this.hero;
    const count = 5 + rank * 3;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      this.shots.push({
        x: h.x + Math.cos(a) * 6, y: h.y - 2 + Math.sin(a) * 6, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230,
        r: 3, dmg: this.power * 0.45, foe: false, life: 0.32, kind: "knife", push: 50, crit: 0.2,
      });
    }
  }

  private shockwave(radius: number, damage: number) {
    const h = this.hero;
    this.waves.push({ x: h.x, y: h.y, r: radius, t: 0 });
    for (const m of this.monsters) {
      if (m.dead || Math.hypot(m.x - h.x, m.y - h.y) > radius + m.r) continue;
      this.hurtMonster(m, damage, { dx: m.x - h.x, dy: m.y - h.y, push: 110 });
    }
  }

  swapWeapon() {
    const h = this.hero;
    if (h.swapCd > 0 || h.cls !== "wanderer") return;
    h.slot = h.slot ? 0 : 1;
    h.swapCd = 0.2;
    h.atkT = 0;
    h.drawT = -1;
    h.atkCd = Math.max(h.atkCd, 0.12);
    this.float(h.x, h.y - 26, WEAPONS[this.weapon].name.toUpperCase(), "#f4ecd8");
    this.sfx("swap");
  }

  /** Puts a weapon from the rack into a slot, trading places if it is already carried. */
  equip(slot: 0 | 1, id: WeaponId) {
    const loadout: Loadout = [...this.hero.loadout];
    if (loadout[1 - slot] === id) loadout[1 - slot] = loadout[slot];
    loadout[slot] = id;
    this.hero.loadout = loadout;
    this.hero.slot = slot;
    this.hero.atkT = 0;
    this.hero.drawT = -1;
  }

  private inSweep(x: number, y: number, r: number) {
    const h = this.hero;
    const dx = x - h.x;
    const dy = y - h.y;
    const d = Math.hypot(dx, dy);
    if (d > h.atkReach + r) return false;
    if (d < r + 5) return true;
    // Wide bodies can be clipped at the edge of the sweep.
    return Math.abs(wrap(Math.atan2(dy, dx) - h.atkAngle)) < h.atkArc + Math.asin(Math.min(1, r / d));
  }

  private inThrust(x: number, y: number, r: number) {
    const h = this.hero;
    const cos = Math.cos(h.atkAngle);
    const sin = Math.sin(h.atkAngle);
    const along = (x - h.x) * cos + (y - h.y) * sin;
    const across = Math.abs((y - h.y) * cos - (x - h.x) * sin);
    return along > -r && along < h.atkReach + r && across < 4 + r;
  }

  private meleeHits() {
    const h = this.hero;
    const def = WEAPONS[this.weapon];
    const thrust = h.atkStyle === "thrust";
    const reaches = (x: number, y: number, r: number) => (thrust ? this.inThrust(x, y, r) : this.inSweep(x, y, r));
    for (const m of this.monsters) {
      if (m.dead || m.hitBy === h.atkId || !reaches(m.x, m.y, m.r)) continue;
      if (!MONSTERS[m.kind].ghost && !this.canSee(h.x, h.y, m.x, m.y)) continue;
      m.hitBy = h.atkId;
      const dx = m.x - h.x;
      const dy = m.y - h.y;
      let damage = h.spinT > 0 ? this.skillPower * h.spinPower : this.power * def.damage;
      // The point of a spear bites far deeper than the shaft.
      if (thrust && Math.hypot(dx, dy) > h.atkReach * 0.65) damage *= 1.3 + this.boon("m_spear") * 0.25;
      this.hurtMonster(m, damage, { dx, dy, push: h.spinT > 0 ? 25 : def.push, melee: true, crit: def.crit, stagger: def.stagger });
      h.mp = Math.min(h.maxMp, h.mp + def.mana);
    }
    this.urns = this.urns.filter((u) => {
      if (!reaches(u.x, u.y, 5)) return true;
      this.breakUrn(u.x, u.y);
      return false;
    });
    // A well-timed swing knocks hostile shots out of the air.
    if (!def.deflects) return;
    for (const s of this.shots) {
      if (s.foe && s.life > 0 && reaches(s.x, s.y, s.r)) {
        s.life = 0;
        this.puff(s.x, s.y, "#f4ecd8", 5);
        this.sfx("smash");
      }
    }
  }

  private breakUrn(x: number, y: number) {
    this.puff(x, y, "#e8803a", 9);
    this.sfx("smash");
    const roll = Math.random();
    if (roll < 0.14) this.drop("heart", x, y, 15);
    else if (roll < 0.19) this.drop("potion", x, y, 1);
    else this.drop("coin", x, y, 10 * this.floor);
  }

  private touchProps(dt: number) {
    const h = this.hero;
    let leaning = false;
    this.urns = this.urns.filter((u) => {
      const dx = h.x - u.x;
      const dy = h.y - u.y;
      const d = Math.hypot(dx, dy);
      if (d > 10.5) return true;
      if (h.moving && h.faceX * dx + h.faceY * dy < 0) leaning = true;
      // Dashing through an urn, or leaning on it for a moment, knocks it over.
      if (h.dashT > 0 || this.urnPush > 0.2) {
        this.breakUrn(u.x, u.y);
        return false;
      }
      if (d < 10) this.slide(h, (dx / (d || 1)) * (10 - d), (dy / (d || 1)) * (10 - d), 5);
      return true;
    });
    this.urnPush = leaning ? this.urnPush + dt : 0;

    this.dungeon.chests.forEach((c, i) => {
      if (this.openedChests.has(i)) return;
      if (Math.hypot(h.x - (c.x * TILE + 8), h.y - (c.y * TILE + 8)) > 15) return;
      this.openedChests.add(i);
      this.openChest(c.x * TILE + 8, c.y * TILE + 8);
    });

    const { rack } = this.dungeon;
    const fromRack = Math.hypot(h.x - (rack.x * TILE + 8), h.y - (rack.y * TILE + 8));
    if (fromRack < 14 && this.rackArmed && h.cls === "wanderer") {
      this.rackArmed = false;
      this.events.push({ type: "armory" });
    } else if (fromRack > 24) this.rackArmed = true;

    const tx = Math.floor(h.x / TILE);
    const ty = Math.floor((h.y + 3) / TILE);
    for (const s of this.dungeon.spikes) {
      if (s.x === tx && s.y === ty && this.spikesUp(s.phase)) this.hurtHero(9 * dmgScale(this.floor), 0, 0);
    }

    const { x, y } = this.dungeon.stairs;
    this.deniedT -= dt;
    if (Math.hypot(h.x - (x * TILE + 8), h.y - (y * TILE + 8)) < 9 && (!this.boss || this.stairsOpen)) {
      if (this.hasKey || this.stairsOpen) this.finish();
      else if (this.deniedT <= 0) {
        this.deniedT = 4;
        this.toast("Sealed. A warden on this floor carries the key.", "warn");
        this.sfx("denied");
      }
    }
  }

  private openChest(x: number, y: number) {
    const h = this.hero;
    this.sfx("chest");
    this.puff(x, y - 4, "#f5cb5c", 20);
    if (h.weapon <= h.armor) {
      h.weapon++;
      this.toast(`Whetstone: weapons +${h.weapon}`, "gold");
    } else {
      h.armor++;
      this.toast(`Sturdier mail: armor +${h.armor}`, "gold");
    }
    this.drop("potion", x, y + 8, 1);
    for (let i = 0; i < 4; i++) this.drop("coin", x, y + 6, 15 * this.floor, 70);
  }

  private finish() {
    this.cleared = true;
    const thorough = this.slain >= this.total;
    const bonus = Math.round(250 * this.floor * (thorough ? 1.5 : 1));
    this.addScore(bonus);
    this.sfx("stairs");
    this.events.push({ type: "cleared", bonus, thorough });
  }

  /* -------------------------------------------------------------- damage */

  heal(amount: number) {
    const h = this.hero;
    const gained = Math.min(h.maxHp - h.hp, Math.round(amount));
    if (gained <= 0) return;
    h.hp += gained;
    this.float(h.x, h.y - 12, `+${gained}`, "#b4de6c");
  }

  hurtHero(amount: number, fromX: number, fromY: number) {
    const h = this.hero;
    if (h.invuln > 0 || h.dead || this.cleared) return;
    const softened = amount * (1 - 0.08 * this.boon("guard")) * (1 - Math.min(0.5, h.armor * 0.055));
    const tough = 1 - Math.min(0.7, this.mod("armor") / 100);
    let dealt = Math.max(1, Math.round(softened * tough * defenseFactor(h.stats.def) * (h.guardT > 0 ? 0.3 : 1)));
    if (this.mod("thorns")) {
      for (const m of this.foesNear(h.x, h.y, 34)) this.hurtMonster(m, (this.skillPower * this.mod("thorns")) / 100);
    }
    if (h.guardT > 0) {
      for (const m of this.foesNear(h.x, h.y, 32)) {
        this.hurtMonster(m, this.skillPower * 0.4, { dx: m.x - h.x, dy: m.y - h.y, push: 240, stun: 0.6 });
      }
      this.sfx("guard");
    }
    if (h.ward > 0) {
      const soaked = Math.min(h.ward, dealt);
      h.ward -= soaked;
      dealt -= soaked;
      this.float(h.x, h.y - 14, `${soaked}`, "#a6f5ff");
      h.invuln = 0.35;
      if (h.ward <= 0) this.blast(h.x, h.y, 48, this.skillPower * 2, { push: 220, stun: 0.6 }, "#a6f5ff");
      this.sfx("guard");
      if (dealt <= 0) return;
    }
    h.hp -= dealt;
    h.invuln = 0.7;
    h.hurt = 0.3;
    // Being hit costs momentum, but does not wipe out a good streak.
    this.combo = Math.floor(this.combo / 2);
    this.shake = Math.min(6, 2.5 + dealt / 9);
    this.hitStop = 0.05;
    this.float(h.x, h.y - 12, `${dealt}`, "#ff5b49", true);
    this.puff(h.x, h.y, "#cf3b40", 10);
    this.sfx("hurt");
    const d = Math.hypot(h.x - fromX, h.y - fromY);
    if (fromX && d > 0.1) this.slide(h, ((h.x - fromX) / d) * 7, ((h.y - fromY) / d) * 7, 5);
    if (h.hp <= 0 && this.mod("lastStand") && !h.stood) {
      h.stood = true;
      h.hp = Math.round(h.maxHp * 0.3);
      h.invuln = 2.5;
      this.float(h.x, h.y - 20, "STILL STANDING", "#ffe37d", true);
      this.blast(h.x, h.y, 60, this.skillPower * 2, { push: 280, stun: 1 }, "#ffe37d");
      this.sfx("guard");
    }
    if (h.hp <= 0) {
      h.hp = 0;
      h.dead = true;
      this.shake = 6;
      this.puff(h.x, h.y, "#f4ecd8", 26, 80);
      this.sfx("death");
      this.events.push({ type: "died" });
    }
  }

  hurtMonster(m: Monster, amount: number, blow: Blow = {}) {
    if (m.dead) return;
    const crit = Math.random() < this.boon("keen") * 0.08 + this.hero.stats.agi * 0.008 + this.mod("crit") / 100 + (blow.crit ?? 0);
    let bonus = 1;
    if (m.boss || m.elite) bonus += this.mod("slayer") / 100;
    if (m.hp < m.maxHp * 0.35) bonus += this.mod("execute") / 100;
    const dealt = Math.max(1, Math.round(amount * bonus * (crit ? 2 + this.mod("critDmg") / 100 : 1) * (0.92 + Math.random() * 0.16)));
    m.hp -= dealt;
    m.flash = 0.1;
    if (m.state === "sleep") this.wake(m);
    const weight = MONSTERS[m.kind].weight;
    if (blow.stagger && m.state === "windup" && weight < 0.5) {
      m.state = "chase";
      m.t = 0;
      m.stun = 0.5;
    }
    if (blow.stun) this.stun(m, blow.stun);
    if (blow.freeze) this.stun(m, blow.freeze, true);
    if (blow.burn) {
      m.burn = Math.max(m.burn, blow.burn);
      m.burnT = 3;
    }
    if (blow.poison) {
      m.poison = Math.max(m.poison, blow.poison);
      m.poisonT = 3;
    }
    // Weapon blows can set off the tree's on-hit talents.
    if (blow.melee && !blow.echoed) this.procs(m, amount);
    // Berserk turns every blow into a little life.
    if (blow.melee && this.hero.rageT > 0) this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + this.hero.maxHp * 0.02);
    const dx = blow.dx ?? 0;
    const dy = blow.dy ?? 0;
    const d = Math.hypot(dx, dy) || 1;
    const give = (blow.push ?? 0) * (1 - weight) * (m.elite ? 0.4 : 1);
    m.kx += (dx / d) * give;
    m.ky += (dy / d) * give;
    const tally = this.texts.find((t) => t.owner === m.id && t.t < 0.4);
    if (tally) {
      tally.sum = (tally.sum ?? 0) + dealt;
      tally.text = `${tally.sum}`;
      tally.t = Math.min(tally.t, 0.12);
      tally.x = m.x;
      if (crit) tally.color = "#ffe37d";
    } else {
      this.texts.push({ x: m.x, y: m.y - m.r - 8, text: `${dealt}`, color: crit ? "#ffe37d" : "#f4ecd8", t: 0, big: crit, owner: m.id, sum: dealt });
    }
    this.puff(m.x, m.y - 4, "#f4ecd8", 3);
    this.sfx(crit ? "crit" : "hit");
    if (blow.melee) {
      this.hitStop = crit ? 0.06 : 0.035;
      this.shake = Math.max(this.shake, crit ? 2.2 : 1);
    }
    if (m.hp <= 0) this.kill(m);
  }

  /** Chances for a weapon hit to burn, freeze, poison, daze or land twice. */
  private procs(m: Monster, amount: number) {
    const roll = (key: ModKey) => Math.random() * 100 < this.mod(key);
    if (roll("burn")) {
      m.burn = Math.max(m.burn, this.skillPower * 0.45);
      m.burnT = 3;
    }
    if (roll("venom")) {
      m.poison = Math.max(m.poison, this.skillPower * 0.45);
      m.poisonT = 3;
    }
    if (roll("chill")) this.stun(m, 0.9, true);
    if (roll("daze")) this.stun(m, 0.7);
    if (roll("echo")) {
      this.after(0.09, () => {
        if (m.dead) return;
        this.slash(m.x, m.y);
        this.hurtMonster(m, amount * 0.7, { echoed: true });
      });
    }
  }

  private kill(m: Monster) {
    const def = MONSTERS[m.kind];
    m.dead = true;
    this.corpses.push({ kind: m.kind, x: m.x, y: m.y + m.r * 0.75 - m.z, t: 0, boss: m.boss, flip: this.hero.x < m.x - 3 });
    this.slain += m.summoned ? 0 : 1;
    this.run.kills++;
    this.combo++;
    this.comboT = COMBO_WINDOW;
    this.run.bestCombo = Math.max(this.run.bestCombo, this.combo);
    const points = def.score * (1 + 0.15 * (this.floor - 1)) * (m.elite ? 3 : 1) * (m.summoned ? 0.4 : 1) * this.multiplier;
    this.addScore(points);
    this.float(m.x, m.y - m.r - 14, `+${Math.round(points)}`, "#f5cb5c", m.boss || m.elite);
    this.puff(m.x, m.y, themeFor(this.floor).accent, m.boss ? 60 : 14, m.boss ? 120 : 65);
    this.puff(m.x, m.y, "#f4ecd8", m.boss ? 40 : 6, m.boss ? 90 : 50);
    this.sfx(m.boss ? "boom" : "kill");

    const xp = Math.round(def.xp * xpScale(this.floor) * (m.elite ? 3 : 1) * (m.summoned ? 0.3 : 1));
    const gems = m.boss ? 14 : m.elite ? 6 : Math.min(3, 1 + Math.floor(def.xp / 9));
    for (let i = 0; i < gems; i++) this.drop("gem", m.x, m.y, Math.max(1, Math.round(xp / gems)), m.boss ? 110 : 45);
    const leech = 2 * this.boon("leech") + this.mod("leech");
    if (leech) this.heal(leech);
    if (Math.random() * 100 < this.mod("blast")) {
      this.after(0.05, () => this.blast(m.x, m.y, 30, this.skillPower * 1.2, { push: 120 }, "#e8803a"));
    }
    if (!m.summoned && Math.random() < 0.07) this.drop("heart", m.x, m.y, 15);

    if (m.elite) {
      this.drop("key", m.x, m.y, 1, 10);
      this.shake = 4;
      this.toast("The warden falls. Take its key.", "gold");
    }
    if (m.boss) {
      this.stairsOpen = true;
      this.shake = 6;
      this.shots = this.shots.filter((s) => !s.foe);
      this.zones = this.zones.filter((z) => z.kind === "wake");
      for (const other of this.monsters) if (other.summoned && !other.dead) this.kill(other);
      this.drop("potion", m.x, m.y, 1);
      this.drop("heart", m.x, m.y, 30, 70);
      for (let i = 0; i < 10; i++) this.drop("coin", m.x, m.y, 20 * this.floor, 130);
      this.toast(`${def.name} is dead. The stairs are open.`, "gold");
    }
  }

  wake(m: Monster) {
    if (m.state !== "sleep") return;
    m.state = "chase";
    if (m.boss && !this.bossAwake) {
      this.bossAwake = true;
      this.shake = 5;
      this.sfx("roar");
    }
    // One noisy fight wakes the rest of the room.
    for (const other of this.monsters) {
      if (other.state === "sleep" && !other.boss && Math.hypot(other.x - m.x, other.y - m.y) < 58) this.wake(other);
    }
  }

  gainXp(amount: number) {
    const h = this.hero;
    h.xp += Math.round(amount * (1 + this.mod("wisdom") / 100));
    while (h.xp >= xpForLevel(h.level)) {
      h.xp -= xpForLevel(h.level);
      h.level++;
      h.maxHp += 6;
      h.points += POINTS_PER_LEVEL;
      h.sp += skillPointsAtLevel(h.level);
      h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * 0.25));
      h.mp = h.maxMp;
      this.pendingLevels++;
      this.puff(h.x, h.y, "#ffe37d", 30, 90);
      this.float(h.x, h.y - 18, "LEVEL UP", "#ffe37d", true);
      this.sfx("level");
    }
  }

  /* ------------------------------------------------------- status points */

  addStat(id: StatId) {
    const h = this.hero;
    if (h.points < 1 || h.stats[id] >= STAT_MAX) return false;
    h.points--;
    h.stats = { ...h.stats, [id]: h.stats[id] + 1 };
    if (id === "vit") {
      h.maxHp += 8;
      h.hp += 8;
    }
    if (id === "int") {
      h.maxMp += 3;
      h.mp += 3;
    }
    return true;
  }

  /** Hands back the status points only. */
  resetStats() {
    const h = this.hero;
    h.maxHp -= h.stats.vit * 8;
    h.maxMp -= h.stats.int * 3;
    h.hp = Math.min(h.hp, h.maxHp);
    h.mp = Math.min(h.mp, h.maxMp);
    h.stats = freshStats();
    h.points = pointsEarned(h.level);
  }

  /* ---------------------------------------------------------- skill tree */

  learnNode(id: string) {
    const h = this.hero;
    const node = nodeById(h.cls, id);
    if (!node || nodeLock(h.cls, node, h.nodes, h.sp)) return false;
    h.sp -= node.cost;
    h.nodes = { ...h.nodes, [id]: (h.nodes[id] ?? 0) + 1 };
    if (node.mods?.hp) {
      h.maxHp += node.mods.hp;
      h.hp += node.mods.hp;
    }
    if (node.mods?.mp) {
      h.maxMp += node.mods.mp;
      h.mp += node.mods.mp;
    }
    // A new skill goes straight onto a free button.
    if (node.skill && h.nodes[id] === 1 && h.cls !== "wanderer") {
      if (ABILITIES[node.skill].ultimate) h.ult ??= node.skill;
      else {
        const free = h.equipped.indexOf(null);
        if (free >= 0) h.equipped = h.equipped.map((skill, i) => (i === free ? node.skill! : skill));
      }
    }
    this.refreshMods();
    return true;
  }

  /** Puts a learned skill on a button; ultimates have a button of their own. */
  equipSkill(skill: string, slot: number) {
    const h = this.hero;
    const node = skillNode(h.cls, skill);
    if (h.cls === "wanderer" || !node || !h.nodes[node.id]) return false;
    if (ABILITIES[skill].ultimate) h.ult = skill;
    else {
      // Moving a skill that is already on a button swaps the two.
      const from = h.equipped.indexOf(skill);
      const next = [...h.equipped];
      if (from >= 0) next[from] = next[slot];
      next[slot] = skill;
      h.equipped = next;
    }
    return true;
  }

  resetTree() {
    const h = this.hero;
    for (const node of allNodes(h.cls)) {
      const rank = h.nodes[node.id] ?? 0;
      h.maxHp -= (node.mods?.hp ?? 0) * rank;
      h.maxMp -= (node.mods?.mp ?? 0) * rank;
    }
    h.hp = Math.min(h.hp, h.maxHp);
    h.mp = Math.min(h.mp, h.maxMp);
    h.nodes = {};
    h.equipped = [null, null, null];
    h.ult = null;
    h.sp = skillPointsEarned(h.level);
    this.refreshMods();
  }

  /* -------------------------------------------------------------- skills */

  private rankOf(skill: string | null) {
    const node = skill ? skillNode(this.hero.cls, skill) : undefined;
    return node ? (this.hero.nodes[node.id] ?? 0) : 0;
  }

  /**
   * What sits on each of the four buttons. The Wanderer's follow the weapon in
   * hand; everyone else chooses their own in the tree.
   */
  buttons(): Array<{ id: string; rank: number } | null> {
    const h = this.hero;
    let ids: Array<string | null> = [...h.equipped, h.ult];
    if (h.cls === "wanderer") {
      const w = this.weapon;
      ids = [`${w}0`, `${w}1`, "secondwind", this.rankOf(`${w}2`) ? `${w}2` : "resolve"];
    }
    return ids.map((id) => {
      const rank = this.rankOf(id);
      return id && rank ? { id, rank } : null;
    });
  }

  cooldownOf(skill: string) {
    return ABILITIES[skill].cooldown * (1 - Math.min(0.6, this.mod("cooldown") / 100));
  }

  manaOf(skill: string) {
    return Math.round(ABILITIES[skill].mana * (1 - Math.min(0.6, this.mod("thrift") / 100)));
  }

  private useSkill(slot: number) {
    const h = this.hero;
    const button = this.buttons()[slot];
    const refuse = (why: string) => {
      this.float(h.x, h.y - 14, why, "#c8c4bd");
      this.sfx("denied");
    };
    if (h.spinT > 0 || h.rush) return;
    if (!button) return refuse("LOCKED");
    if (h.cds[button.id] > 0) return refuse("NOT READY");
    const skill = ABILITIES[button.id];
    const mana = this.manaOf(skill.id);
    if (h.mp < mana) return refuse("NO MANA");
    h.atkT = 0;
    h.drawT = -1;
    if (!skill.cast(this, button.rank)) return refuse("NO TARGET");
    h.mp -= mana;
    h.cds[skill.id] = this.cooldownOf(skill.id);
    if (this.mod("mend")) this.heal(this.mod("mend"));
    if (skill.ultimate) this.float(h.x, h.y - 20, skill.name.toUpperCase(), "#ffe37d");
  }

  /** Strikes everything along a straight line. */
  line(angle: number, length: number, width: number, damage: number, effects: Blow, color: string) {
    const h = this.hero;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    // The line stops at the first wall.
    let reach = 8;
    while (reach < length && this.isFloor(Math.floor((h.x + cos * reach) / TILE), Math.floor((h.y + sin * reach) / TILE))) reach += 6;
    this.fx.push({ kind: "beam", x: h.x, y: h.y - 2, t: 0, dur: 0.3, angle, r: width, points: [{ x: h.x + cos * reach, y: h.y - 2 + sin * reach }] });
    for (const m of this.monsters) {
      const along = (m.x - h.x) * cos + (m.y - h.y) * sin;
      const across = Math.abs((m.y - h.y) * cos - (m.x - h.x) * sin);
      if (m.dead || along < -m.r || along > reach + m.r || across > width / 2 + m.r) continue;
      this.hurtMonster(m, damage, { ...effects, dx: cos, dy: sin, push: 120 });
      this.puff(m.x, m.y, color, 5);
    }
    for (const s of this.shots) {
      const along = (s.x - h.x) * cos + (s.y - h.y) * sin;
      if (s.foe && along > 0 && along < reach && Math.abs((s.y - h.y) * cos - (s.x - h.x) * sin) < width) s.life = 0;
    }
  }

  /** Buffs running out, circling blades and ground effects. */
  private updatePowers(dt: number) {
    const h = this.hero;
    if (h.buffs.length) {
      for (const b of h.buffs) {
        b.t -= dt;
        if (Math.random() < dt * 8) this.puff(h.x, h.y + 4, b.color, 1, 20);
      }
      if (h.buffs.some((b) => b.t <= 0)) {
        h.buffs = h.buffs.filter((b) => b.t > 0);
        this.refreshMods();
      }
    }
    if (h.blades) {
      h.blades.t -= dt;
      for (let i = 0; i < h.blades.count; i++) {
        const { x, y } = this.blade(i);
        for (const m of this.monsters) {
          if (m.dead || m.orbitCd > 0 || Math.hypot(m.x - x, m.y - y) > m.r + 6) continue;
          m.orbitCd = 0.3;
          this.hurtMonster(m, h.blades.dmg, { dx: m.x - h.x, dy: m.y - h.y, push: 50 });
        }
        for (const s of this.shots) if (s.foe && Math.hypot(s.x - x, s.y - y) < 7) s.life = 0;
      }
      if (h.blades.t <= 0) h.blades = null;
    }
    for (const f of this.fields) {
      f.t += dt;
      f.next -= dt;
      if (f.follow) {
        f.x = h.x;
        f.y = h.y;
      }
      if (f.pull) {
        for (const m of this.monsters) {
          const d = Math.hypot(f.x - m.x, f.y - m.y);
          if (m.dead || m.boss || d > f.r + 24 || d < 5) continue;
          if (m.state === "sleep") this.wake(m);
          this.slide(m, ((f.x - m.x) / d) * f.pull * dt, ((f.y - m.y) / d) * f.pull * dt, Math.min(m.r, 7));
        }
      }
      if (f.next > 0) continue;
      f.next = f.every;
      if (f.shoot) {
        const foe = this.nearestFoe(f.x, f.y, 140);
        if (foe) {
          const a = Math.atan2(foe.y - f.y, foe.x - f.x);
          this.shots.push({
            x: f.x, y: f.y - 2, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, r: 3.5, dmg: f.dmg, foe: false, life: 0.6,
            kind: f.shoot, push: 30, stun: f.stun, freeze: f.freeze, burn: f.burn, poison: f.poison,
          });
        }
        continue;
      }
      if (f.dmg > 0) {
        for (const m of this.foesNear(f.x, f.y, f.r)) {
          this.hurtMonster(m, f.dmg, { stun: f.stun, freeze: f.freeze, burn: f.burn, poison: f.poison });
        }
      }
      if (Math.hypot(h.x - f.x, h.y - f.y) < f.r) {
        if (f.heal && h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + Math.ceil(f.heal));
        if (f.mana) h.mp = Math.min(h.maxMp, h.mp + f.mana);
      }
    }
    this.fields = this.fields.filter((f) => f.t < f.dur);
  }

  blade(i: number) {
    const b = this.hero.blades!;
    const a = -this.hero.orbit * 2 + (i / b.count) * Math.PI * 2;
    return { x: this.hero.x + Math.cos(a) * b.r, y: this.hero.y - 1 + Math.sin(a) * b.r * 0.85 };
  }

  /** Runs something later, in game time; dropped if the floor ends first. */
  after(delay: number, run: () => void) {
    this.tasks.push({ t: delay, run });
  }

  repeat(every: number, times: number, run: (i: number) => void, delay = 0) {
    for (let i = 0; i < times; i++) this.after(delay + i * every, () => run(i));
  }

  private runTasks(dt: number) {
    if (!this.tasks.length) return;
    for (const task of this.tasks) task.t -= dt;
    const due = this.tasks.filter((task) => task.t <= 0);
    this.tasks = this.tasks.filter((task) => task.t > 0);
    for (const task of due) task.run();
  }

  /** Foes in sight of a point, nearest first. */
  foesNear(x: number, y: number, range: number) {
    return this.monsters
      .map((m) => ({ m, d: Math.hypot(m.x - x, m.y - y) - m.r }))
      .filter(({ m, d }) => !m.dead && d < range && this.canSee(x, y, m.x, m.y))
      .sort((a, b) => a.d - b.d)
      .map(({ m }) => m);
  }

  nearestFoe(x: number, y: number, range: number, skip?: Set<number>): Monster | undefined {
    return this.foesNear(x, y, range).find((m) => !skip?.has(m.id));
  }

  /** Strikes everything around a point and wipes hostile shots inside it. */
  blast(x: number, y: number, radius: number, damage: number, blow: { push: number; stun?: number }, color: string) {
    this.waves.push({ x, y, r: radius, t: 0, color });
    for (const m of this.foesNear(x, y, radius)) this.hurtMonster(m, damage, { dx: m.x - x, dy: m.y - y, ...blow });
    for (const s of this.shots) if (s.foe && Math.hypot(s.x - x, s.y - y) < radius) s.life = 0;
    this.urns = this.urns.filter((u) => {
      if (Math.hypot(u.x - x, u.y - y) > radius) return true;
      this.breakUrn(u.x, u.y);
      return false;
    });
  }

  /** Stops a monster in its tracks. Bosses only slow down; heavy brutes recover sooner. */
  stun(m: Monster, seconds: number, ice = false) {
    if (m.boss) {
      m.slow = Math.max(m.slow, seconds * 1.5);
      return;
    }
    const held = MONSTERS[m.kind].weight >= 0.5 ? seconds * 0.6 : seconds;
    m.stun = Math.max(m.stun, held);
    if (ice) m.ice = Math.max(m.ice, held);
    m.state = "chase";
    m.t = 0;
    if (!MONSTERS[m.kind].flying) m.z = 0;
  }

  /** Puts the hero on the far side of a foe, facing it. */
  stepBehind(m: Monster) {
    const h = this.hero;
    const base = Math.atan2(m.y - h.y, m.x - h.x);
    for (const turn of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI]) {
      const x = m.x + Math.cos(base + turn) * (m.r + 9);
      const y = m.y + Math.sin(base + turn) * (m.r + 9);
      if (this.blocked(x, y, 5)) continue;
      h.x = x;
      h.y = y;
      break;
    }
    this.turnTo(m.x - h.x, m.y - h.y);
  }

  slash(x: number, y: number) {
    this.fx.push({ kind: "slash", x, y, t: 0, dur: 0.16, angle: Math.random() * Math.PI });
  }

  /** Three different upgrades that still have ranks left. */
  offerBoons(): Boon[] {
    const pool = BOONS.filter((b) => this.boon(b.id) < b.max && (!b.weapon || this.hero.loadout.includes(b.weapon)));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 3);
  }

  applyBoon(id: BoonId) {
    const h = this.hero;
    h.boons[id] = this.boon(id) + 1;
    if (id === "vigor") {
      h.maxHp += 25;
      h.hp = Math.min(h.maxHp, h.hp + 40);
    }
    if (id === "arcana") {
      h.maxMp += 15;
      h.mp = h.maxMp;
    }
    // A moment of safety after the menu closes.
    h.invuln = Math.max(h.invuln, 0.8);
  }

  /* ---------------------------------------------------------- simulation */

  private updateFlow() {
    const { w, tiles } = this.dungeon;
    const key = Math.floor(this.hero.y / TILE) * w + Math.floor(this.hero.x / TILE);
    if (key === this.flowKey) return;
    this.flowKey = key;
    this.flow.fill(-1);
    this.flow[key] = 0;
    const queue = [key];
    for (let head = 0; head < queue.length; head++) {
      const at = queue[head];
      const d = this.flow[at];
      if (d > 40) break;
      for (const next of [at - 1, at + 1, at - w, at + w]) {
        if (tiles[next] === FLOOR && this.flow[next] < 0) {
          this.flow[next] = d + 1;
          queue.push(next);
        }
      }
    }
  }

  /** Lights up what the hero can actually see, plus the walls around it. */
  private reveal() {
    const { w, h, seen, roomAt, rooms } = this.dungeon;
    const tx = Math.floor(this.hero.x / TILE);
    const ty = Math.floor(this.hero.y / TILE);
    if (ty * w + tx === this.seenKey) return;
    this.seenKey = ty * w + tx;
    // Two rows upward: the face of a wall, then the top of it.
    let known = 0;
    const mark = (x: number, y: number) => {
      for (let oy = -2; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const px = x + ox;
          const py = y + oy;
          if (px < 0 || py < 0 || px >= w || py >= h) continue;
          if (!seen[py * w + px]) {
            seen[py * w + px] = 1;
            known++;
          }
        }
      }
    };
    for (let y = ty - 5; y <= ty + 5; y++) {
      for (let x = tx - 5; x <= tx + 5; x++) {
        if ((x - tx) ** 2 + (y - ty) ** 2 > 27 || !this.isFloor(x, y)) continue;
        if (this.canSee(this.hero.x, this.hero.y, x * TILE + 8, y * TILE + 8)) mark(x, y);
      }
    }
    const room = rooms[roomAt[ty * w + tx]];
    if (room) {
      for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) if (this.isFloor(x, y)) mark(x, y);
      // Bosses are tall: clear the rock above their hall so their heads are not cut off.
      if (room.role === "boss") for (let x = room.x; x < room.x + room.w; x++) for (let y = room.y - 2; y >= room.y - 3; y--) mark(x, y);
    }
    // New ground was lit, so any cached darkness for this floor is out of date.
    if (known) this.dungeon.seenVersion++;
  }

  private stepMonster(m: Monster, dt: number) {
    if (m.dead) return;
    m.flash = Math.max(0, m.flash - dt);
    m.orbitCd = Math.max(0, m.orbitCd - dt);
    m.fireCd = Math.max(0, m.fireCd - dt);
    m.slow = Math.max(0, m.slow - dt);
    m.ice = Math.max(0, m.ice - dt);
    if (m.poisonT > 0) {
      const before = Math.ceil(m.poisonT * 2);
      m.poisonT -= dt;
      if (Math.ceil(m.poisonT * 2) !== before) {
        this.puff(m.x, m.y, "#5fae4b", 2, 25);
        this.hurtMonster(m, m.poison * 0.5);
        if (m.dead) return;
      }
    }
    if (m.burnT > 0) {
      const before = Math.ceil(m.burnT * 2);
      m.burnT -= dt;
      if (Math.ceil(m.burnT * 2) !== before) {
        this.puff(m.x, m.y - 3, "#e8803a", 3, 30);
        this.hurtMonster(m, m.burn * 0.5);
        if (m.dead) return;
      }
    }
    if (Math.abs(m.kx) + Math.abs(m.ky) > 2) {
      if (MONSTERS[m.kind].ghost) {
        m.x += m.kx * dt;
        m.y += m.ky * dt;
      } else {
        this.slide(m, m.kx * dt, m.ky * dt, Math.min(m.r, 7));
      }
      const drag = Math.exp(-9 * dt);
      m.kx *= drag;
      m.ky *= drag;
    }
    if (m.state === "sleep") {
      m.anim += dt * 1.5;
      const near = Math.hypot(this.hero.x - m.x, this.hero.y - m.y);
      const range = m.boss ? 100 : 92;
      if (!this.hero.dead && near < range && this.canSee(m.x, m.y, this.hero.x, this.hero.y)) this.wake(m);
      return;
    }
    updateMonster(this, m, dt);
  }

  /** Keeps a crowd from collapsing into a single pile. */
  private separate(dt: number) {
    const list = this.monsters;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.state === "sleep" || a.dead) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.state === "sleep" || b.dead) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = (a.r + b.r) * 0.85;
        if (Math.abs(dx) > min || Math.abs(dy) > min) continue;
        const d = Math.hypot(dx, dy) || 0.1;
        if (d >= min) continue;
        const push = Math.min(1, dt * 12) * (min - d);
        const aw = a.boss ? 0 : b.boss ? 1 : 0.5;
        if (aw) this.slide(a, (-dx / d) * push * aw, (-dy / d) * push * aw, Math.min(a.r, 7));
        if (aw < 1) this.slide(b, (dx / d) * push * (1 - aw), (dy / d) * push * (1 - aw), Math.min(b.r, 7));
      }
    }
  }

  private updateShots(dt: number) {
    const h = this.hero;
    for (const s of this.shots) {
      if (s.kind === "arcane") this.steer(s, dt);
      if (s.kind === "axe" && s.turn !== undefined && (s.turn -= dt) <= 0) {
        // On its way back it cuts everyone a second time.
        if (s.turn + dt > 0) s.hits = [];
        const d = Math.hypot(h.x - s.x, h.y - s.y) || 1;
        s.vx = ((h.x - s.x) / d) * 260;
        s.vy = ((h.y - s.y) / d) * 260;
        if (d < 12) s.life = 0;
      }
      if (s.kind === "crescent") {
        for (const o of this.shots) if (o.foe && Math.hypot(o.x - s.x, o.y - s.y) < s.r + 4) o.life = 0;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      // Shots are spawned 2px above the body, so their floor position matches the line of sight.
      if (!this.isFloor(Math.floor(s.x / TILE), Math.floor((s.y + 2) / TILE))) {
        if (s.kind === "axe") {
          // Walls send it home early; on the way back it ignores them.
          s.turn = Math.min(s.turn ?? 0, 0.001);
          if (s.life > 0) continue;
        }
        s.life = 0;
        this.puff(s.x, s.y, s.foe ? "#c8c4bd" : "#e8803a", 4);
        if (s.splash) this.burst(s);
        continue;
      }
      if (s.foe) {
        if (Math.hypot(h.x - s.x, h.y - s.y) < s.r + 4.5 && h.invuln <= 0) {
          this.hurtHero(s.dmg, s.x - s.vx, s.y - s.vy);
          s.life = 0;
        }
        continue;
      }
      if (s.kind === "fire" && Math.random() < 0.5) this.trail(s, "#e8803a");
      if (s.kind === "arcane" && Math.random() < 0.7) this.trail(s, "#84dbe2");
      this.urns = this.urns.filter((u) => {
        if (s.life <= 0 || Math.hypot(u.x - s.x, u.y - s.y) > 7) return true;
        this.breakUrn(u.x, u.y);
        if (!s.pierce) s.life = 0;
        return false;
      });
      if (s.life <= 0) continue;
      for (const m of this.monsters) {
        if (m.dead || s.hits?.includes(m.id) || Math.hypot(m.x - s.x, m.y - s.y) > m.r + s.r + 1) continue;
        const weaponShot = s.kind === "arrow" || s.kind === "arcane" || s.kind === "knife";
        this.hurtMonster(m, s.dmg, { dx: s.vx, dy: s.vy, push: s.push ?? 90, crit: s.crit, stun: s.stun, burn: s.burn, poison: s.poison, melee: false });
        if (weaponShot && !m.dead) this.procs(m, s.dmg);
        this.puff(s.x, s.y, s.kind === "arcane" ? "#a6f5ff" : "#f5cb5c", 6);
        if (s.kind === "arcane") h.mp = Math.min(h.maxMp, h.mp + WEAPONS.staff.mana);
        if (s.freeze) this.stun(m, s.freeze, true);
        if (s.splash) this.burst(s, m);
        if (s.pierce) {
          s.pierce--;
          (s.hits ??= []).push(m.id);
          continue;
        }
        s.life = 0;
        break;
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  private trail(s: Shot, color: string) {
    this.particles.push({ x: s.x, y: s.y - 3, vx: 0, vy: -8, life: 0.25, max: 0.25, color, size: 1, gravity: 0 });
  }

  /** Orbs curve gently toward the nearest foe ahead of them. */
  private steer(s: Shot, dt: number) {
    let target: Monster | null = null;
    let best = 80;
    for (const m of this.monsters) {
      const d = Math.hypot(m.x - s.x, m.y - s.y);
      if (m.dead || d >= best || (m.x - s.x) * s.vx + (m.y - s.y) * s.vy < 0) continue;
      best = d;
      target = m;
    }
    if (!target) return;
    const speed = Math.hypot(s.vx, s.vy);
    const heading = Math.atan2(s.vy, s.vx);
    const turn = Math.max(-5 * dt, Math.min(5 * dt, wrap(Math.atan2(target.y - s.y, target.x - s.x) - heading)));
    s.vx = Math.cos(heading + turn) * speed;
    s.vy = Math.sin(heading + turn) * speed;
  }

  private burst(s: Shot, struck?: Monster) {
    const radius = s.splash ?? 0;
    this.waves.push({ x: s.x, y: s.y, r: radius, t: 0.1, color: s.freeze ? "#a6f5ff" : undefined });
    if (s.freeze) {
      this.puff(s.x, s.y, "#a6f5ff", 20, 80);
      this.sfx("freeze");
    }
    for (const m of this.monsters) {
      if (m === struck || m.dead || Math.hypot(m.x - s.x, m.y - s.y) > radius + m.r) continue;
      this.hurtMonster(m, s.dmg * (s.splashShare ?? 0.5), { dx: m.x - s.x, dy: m.y - s.y, push: 60 });
      if (s.freeze) this.stun(m, s.freeze, true);
    }
  }

  private updateZones(dt: number) {
    const h = this.hero;
    for (const z of this.zones) {
      z.t += dt;
      if (z.kind === "wake") {
        for (const m of this.monsters) {
          if (m.dead || m.fireCd > 0 || Math.hypot(m.x - z.x, m.y - z.y) > z.r + m.r) continue;
          m.fireCd = 0.4;
          this.hurtMonster(m, z.dmg);
        }
      } else if (z.kind === "fire") {
        if (z.t > 0.25 && Math.hypot(h.x - z.x, h.y + 3 - z.y) < z.r) this.hurtHero(z.dmg, z.x, z.y);
      } else if (z.t >= z.dur) {
        this.shake = Math.max(this.shake, 3);
        this.puff(z.x, z.y, "#c8c4bd", 16, 90);
        this.sfx("boom");
        if (Math.hypot(h.x - z.x, h.y + 3 - z.y) < z.r + 3) this.hurtHero(z.dmg, z.x, z.y);
      }
    }
    this.zones = this.zones.filter((z) => z.t < z.dur);
  }

  private updatePickups(dt: number) {
    const h = this.hero;
    for (const p of this.pickups) {
      p.t += dt;
      const dx = h.x - p.x;
      const dy = h.y - p.y;
      const d = Math.hypot(dx, dy) || 0.1;
      const eager = p.kind === "gem" || p.kind === "coin";
      // Experience always finds its way home, so nobody has to sweep the floor.
      const pull = eager && (this.stairsOpen || p.t > 0.35) ? (this.stairsOpen ? 600 : 105) : p.kind === "key" ? 40 : 26;
      const wanted = p.kind === "heart" ? h.hp < h.maxHp : p.kind === "potion" ? h.potions < MAX_POTIONS : true;
      if (!h.dead && wanted && p.t > 0.3 && d < pull) {
        const v = 70 + p.t * 60 + (pull - d);
        p.x += (dx / d) * Math.min(d, v * dt);
        p.y += (dy / d) * Math.min(d, v * dt);
      } else if (Math.abs(p.vx) + Math.abs(p.vy) > 1) {
        this.slide(p, p.vx * dt, p.vy * dt, 3);
        const drag = Math.exp(-5 * dt);
        p.vx *= drag;
        p.vy *= drag;
      }
      if (h.dead || !wanted || p.t < 0.3 || d > 9) continue;
      p.taken = true;
      if (p.kind === "gem") {
        this.gainXp(p.value);
        this.sfx("gem");
      } else if (p.kind === "coin") {
        this.addScore(p.value);
        this.float(p.x, p.y - 8, `+${p.value}`, "#f5cb5c");
        this.sfx("coin");
      } else if (p.kind === "heart") {
        this.heal(p.value + h.maxHp * 0.06);
        this.sfx("heal");
      } else if (p.kind === "potion") {
        h.potions++;
        this.float(p.x, p.y - 8, "+POTION", "#ff5b49");
        this.sfx("pick");
      } else {
        this.hasKey = true;
        this.toast("You have the key. Find the stairs.", "gold");
        this.sfx("key");
      }
    }
    this.pickups = this.pickups.filter((p) => !p.taken);
  }

  private updateEffects(dt: number) {
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const t of this.texts) t.t += dt;
    this.texts = this.texts.filter((t) => t.t < 0.8);
    for (const c of this.corpses) c.t += dt;
    this.corpses = this.corpses.filter((c) => c.t < CORPSE_TIME * (c.boss ? 2 : 1));
    for (const w of this.waves) w.t += dt;
    this.waves = this.waves.filter((w) => w.t < 0.28);
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter((f) => f.t < f.dur);
  }

  /** What carries over to the next floor. */
  heroStats(): HeroStats {
    const { hp, maxHp, mp, maxMp, level, xp, weapon, armor, potions, boons, loadout, slot, points, stats, cls, sp, nodes, equipped, ult } = this.hero;
    return { hp, maxHp, mp, maxMp, level, xp, weapon, armor, potions, boons: { ...boons }, loadout: [...loadout], slot, points, stats, cls, sp, nodes: { ...nodes }, equipped: [...equipped], ult };
  }
}
