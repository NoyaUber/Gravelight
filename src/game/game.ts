import { DEFAULT_LOOK, TYPICAL_HAIR, randomLook, sanitizeLook, type HeroLook } from "../art/hero";
import { Sound } from "./audio";
import {
  FINAL_FLOOR, floorInDungeon, isBossFloor, themeFor, xpForLevel, type Boon, type BoonId, type MonsterKind,
} from "./config";
import { Input } from "./input";
import { Renderer, bossName } from "./render";
import { ABILITIES } from "./abilities";
import { CLASSES, isClassId, type ClassId } from "./classes";
import { freshStats, pointsEarned, type StatId, type Stats } from "./skills";
import { allNodes, skillPointsEarned, type Ranks } from "./tree";
import { QUICKSAVE_KEY, QUICKSAVE_MAX, readQuickSave, type QuickSave } from "./quicksave";
import { isWeaponId, type WeaponId } from "./weapons";
import { BOLT_COST, COMBO_WINDOW, DASH_COOLDOWN, World, newHeroStats, type HeroStats, type Loadout, type RunStats } from "./world";

export type Screen = "title" | "creator" | "armory" | "status" | "tree" | "card" | "saves" | "playing" | "levelup" | "paused" | "dead" | "victory";
/** Making a hero for a new run, or restyling the one already below ground. */
export type CreatorMode = "new" | "edit";

/** Who the player is: kept between runs. */
export interface Profile {
  name: string;
  look: HeroLook;
  /** The Wanderer's two weapons; the other heroes bring their own. */
  loadout: Loadout;
  cls: ClassId;
}

interface Checkpoint {
  floor: number;
  seed: number;
  hero: HeroStats;
  run: RunStats;
}

export interface Toast {
  id: number;
  text: string;
  tone: "good" | "warn" | "gold";
}

export interface SkillButton {
  id: string;
  name: string;
  icon: string;
  ultimate: boolean;
  ready: boolean;
  /** Share of the cooldown still to run. */
  wait: number;
}

export interface Snapshot {
  screen: Screen;
  profile: Profile;
  creatorMode: CreatorMode;
  loadout: Loadout;
  slot: 0 | 1;
  floor: number;
  floorInDungeon: number;
  bossFloor: boolean;
  dungeonName: string;
  tagline: string;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  level: number;
  xp: number;
  xpNeed: number;
  weapon: number;
  armor: number;
  potions: number;
  score: number;
  best: number;
  newBest: boolean;
  multiplier: number;
  comboLeft: number;
  dashReady: number;
  canBolt: boolean;
  goal: string;
  bossName: string;
  bossHp: number;
  toast: Toast | null;
  /** Status points and skill points are two separate purses. */
  points: number;
  stats: Stats;
  cls: ClassId;
  sp: number;
  nodes: Ranks;
  equipped: Array<string | null>;
  ult: string | null;
  /** The four skill buttons as they stand right now. */
  buttons: Array<SkillButton | null>;
  offers: Boon[];
  owned: Partial<Record<BoonId, number>>;
  /** Score awarded for the floor just finished, shown on the next card. */
  bonus: number;
  thorough: boolean;
  kills: number;
  bestCombo: number;
  time: number;
  saved: { floor: number; level: number; score: number; dungeon: string } | null;
  /** Quick saves, newest first, plus the one you may write now. */
  quick: Array<{ floor: number; level: number; score: number; when: number }>;
  canSave: boolean;
  muted: boolean;
  shake: boolean;
}

export const NAMES = [
  "Aldric", "Brenna", "Cael", "Dagny", "Elowen", "Fenn", "Gwyn", "Hale", "Isolde", "Joren", "Kestrel", "Lyra",
  "Mirel", "Nox", "Orrin", "Petra", "Quill", "Rowan", "Sable", "Tamsin", "Ulric", "Vesper", "Wren", "Yara",
];

const SAVE_KEY = "gravelight.save.v1";
const BEST_KEY = "gravelight.best.v1";
const PREFS_KEY = "gravelight.prefs.v1";
const HERO_KEY = "gravelight.hero.v1";
const STEP = 1 / 60;
const CARD_TIME = 2.1;
/** Menus ignore input this long, so mashing attack never picks for you. */
const MENU_GUARD_MS = 350;

/** Storage can be unavailable (private windows, embeds); the game runs without it. */
function load<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function store(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Nothing to do: progress simply lasts for this visit only.
  }
}

/** Always two different, known weapons. */
function sanitizeLoadout(raw: unknown): Loadout {
  const list: unknown[] = Array.isArray(raw) ? raw : [];
  const first: WeaponId = isWeaponId(list[0]) ? list[0] : "sword";
  let second: WeaponId = isWeaponId(list[1]) ? list[1] : "bow";
  if (second === first) second = first === "sword" ? "bow" : "sword";
  return [first, second];
}

function sanitizeProfile(raw: Partial<Profile> | null): Profile {
  return {
    name: typeof raw?.name === "string" ? raw.name.slice(0, 12) : NAMES[0],
    look: raw?.look ? sanitizeLook(raw.look) : { ...DEFAULT_LOOK },
    loadout: sanitizeLoadout(raw?.loadout),
    cls: isClassId(raw?.cls) ? raw.cls : "knight",
  };
}

const statsOf = (raw: Partial<Stats> | undefined): Stats => {
  const stats = freshStats();
  for (const id of Object.keys(stats) as StatId[]) if (Number.isInteger(raw?.[id])) stats[id] = raw![id]!;
  return stats;
};

const ranksOf = (cls: ClassId, raw: unknown): Ranks => {
  const source = (raw ?? {}) as Ranks;
  const ranks: Ranks = {};
  for (const node of allNodes(cls)) {
    const rank = source[node.id];
    if (Number.isInteger(rank) && rank > 0) ranks[node.id] = Math.min(node.max, rank);
  }
  return ranks;
};

/** Every quick save held in storage, newest first; anything unreadable is dropped. */
const readQuickSaves = (): QuickSave[] => {
  const list = load<unknown[]>(QUICKSAVE_KEY);
  return (Array.isArray(list) ? list : []).map(readQuickSave).filter((s): s is QuickSave => !!s).slice(0, QUICKSAVE_MAX);
};

const isCheckpoint = (c: Checkpoint | null): c is Checkpoint =>
  !!c && Number.isInteger(c.floor) && c.floor > 0 && !!c.hero && c.hero.maxHp > 0 && !!c.run && Number.isFinite(c.run.score);

const randomSeed = () => Math.floor(Math.random() * 2 ** 31);
const randomName = () => NAMES[Math.floor(Math.random() * NAMES.length)];
const freshRun = (): RunStats => ({ score: 0, kills: 0, bestCombo: 0, time: 0 });

export class Game {
  readonly input = new Input();
  readonly sound = new Sound();
  world: World;
  private renderer: Renderer | null = null;
  private minimap: HTMLCanvasElement | null = null;
  private screen: Screen = "title";
  private profile: Profile;
  private quicksaves: QuickSave[];
  private creatorMode: CreatorMode = "new";
  private checkpoint: Checkpoint | null;
  private best: number;
  private bestAtStart = 0;
  private bonus = 0;
  private thorough = false;
  private toast: Toast | null = null;
  private toastT = 0;
  private offers: Boon[] = [];
  private shakeOn: boolean;
  private raf = 0;
  private last = 0;
  private debt = 0;
  private wait = 0;
  private cardT = 0;
  private levelT = 0;
  private menuSince = 0;
  private publishT = 0;
  private listeners = new Set<() => void>();
  private snapshot: Snapshot;

  constructor() {
    const prefs = load<{ muted?: boolean; shake?: boolean }>(PREFS_KEY);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.shakeOn = prefs?.shake ?? !calm;
    this.sound.muted = prefs?.muted ?? false;
    this.best = Number(load<number>(BEST_KEY)) || 0;
    this.profile = sanitizeProfile(load<Profile>(HERO_KEY));
    const saved = load<Checkpoint>(SAVE_KEY);
    this.checkpoint = isCheckpoint(saved) ? this.upgradeSave(saved) : null;
    this.quicksaves = readQuickSaves();
    this.world = this.titleWorld();
    this.snapshot = this.build();
  }

  /**
   * Saves from before there were classes continue as a Wanderer, keeping their
   * weapons and level, with every point handed back to spend again.
   */
  private upgradeSave(c: Checkpoint): Checkpoint {
    const old = c.hero as Partial<HeroStats> & HeroStats;
    const known = isClassId(old.cls);
    const cls: ClassId = known ? old.cls : "wanderer";
    const stats = known ? statsOf(old.stats) : freshStats();
    const spent = Object.values(stats).reduce((a, b) => a + b, 0);
    const equipped = [0, 1, 2].map((i) => (known && old.equipped?.[i] && ABILITIES[old.equipped[i]!] ? old.equipped[i] : null));
    return {
      ...c,
      hero: {
        hp: old.hp, maxHp: old.maxHp, mp: old.mp, maxMp: old.maxMp, level: old.level, xp: old.xp,
        weapon: old.weapon, armor: old.armor, potions: old.potions, boons: old.boons ?? {},
        loadout: CLASSES[cls].weapon ? [CLASSES[cls].weapon!, CLASSES[cls].weapon!] : sanitizeLoadout(old.loadout ?? this.profile.loadout),
        slot: old.slot === 1 ? 1 : 0,
        cls, stats,
        points: known && Number.isInteger(old.points) ? old.points : pointsEarned(old.level) - spent,
        sp: known && Number.isInteger(old.sp) ? old.sp : skillPointsEarned(old.level),
        nodes: known ? ranksOf(cls, old.nodes) : {},
        equipped,
        ult: known && old.ult && ABILITIES[old.ult] ? old.ult : null,
      },
    };
  }

  /* ------------------------------------------------------- React bridge */

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = () => this.snapshot;

  private publish() {
    const next = this.build();
    const prev = this.snapshot;
    const changed = (Object.keys(next) as Array<keyof Snapshot>).some((k) => next[k] !== prev[k]);
    if (!changed) return;
    this.snapshot = next;
    this.listeners.forEach((l) => l());
  }

  private build(): Snapshot {
    const { world } = this;
    const { hero, run, boss } = world;
    const theme = themeFor(world.floor);
    const goal = world.objective;
    const c = this.checkpoint;
    // Keep the same object while nothing changed, so React can skip the menu.
    const prev = this.snapshot as Snapshot | undefined;
    const saved =
      c && prev?.saved && prev.saved.floor === c.floor && prev.saved.score === c.run.score && prev.saved.level === c.hero.level
        ? prev.saved
        : c && { floor: c.floor, level: c.hero.level, score: c.run.score, dungeon: themeFor(c.floor).name };
    return {
      screen: this.screen,
      profile: this.profile,
      creatorMode: this.creatorMode,
      loadout: hero.loadout,
      slot: hero.slot,
      floor: world.floor,
      floorInDungeon: floorInDungeon(world.floor),
      bossFloor: isBossFloor(world.floor),
      dungeonName: theme.name,
      tagline: theme.tagline,
      hp: Math.ceil(hero.hp),
      maxHp: hero.maxHp,
      mp: Math.floor(hero.mp),
      maxMp: hero.maxMp,
      level: hero.level,
      xp: hero.xp,
      xpNeed: xpForLevel(hero.level),
      weapon: hero.weapon,
      armor: hero.armor,
      potions: hero.potions,
      score: run.score,
      best: this.best,
      newBest: run.score > 0 && run.score > this.bestAtStart,
      multiplier: world.multiplier,
      comboLeft: world.combo > 0 ? Math.max(0, Math.round((world.comboT / COMBO_WINDOW) * 20) / 20) : 0,
      dashReady: Math.round((1 - hero.dashCd / DASH_COOLDOWN) * 10) / 10,
      canBolt: hero.mp >= BOLT_COST,
      goal:
        goal?.kind === "stairs" ? "Take the stairs down"
        : goal?.kind === "key" ? "Pick up the key"
        : goal?.kind === "boss" ? `Slay ${bossName(world).replace(/^The /, "the ")}`
        : goal?.kind === "warden" ? "Slay the warden for its key"
        : "",
      bossName: boss && world.bossAwake && !boss.dead ? bossName(world) : "",
      bossHp: boss && !boss.dead ? Math.max(0, Math.round((boss.hp / boss.maxHp) * 100)) / 100 : 0,
      toast: this.toast,
      points: hero.points,
      stats: hero.stats,
      cls: hero.cls,
      sp: hero.sp,
      nodes: hero.nodes,
      equipped: hero.equipped,
      ult: hero.ult,
      buttons: this.buttonState(),
      offers: this.offers,
      owned: hero.boons,
      bonus: this.bonus,
      thorough: this.thorough,
      kills: run.kills,
      bestCombo: run.bestCombo,
      time: Math.floor(run.time),
      saved,
      quick: this.quicksaves.map((s) => ({ floor: s.floor, level: s.hero.level, score: s.run.score, when: s.when })),
      canSave: this.screen === "playing" && !hero.dead && !world.cleared,
      muted: this.sound.muted,
      shake: this.shakeOn,
    };
  }

  private lastButtons: Array<SkillButton | null> = [];
  private buttonKey = "";

  /** The same array is handed out until something on a button changes. */
  private buttonState() {
    const { world } = this;
    const buttons = world.buttons().map((b): SkillButton | null => {
      if (!b) return null;
      const skill = ABILITIES[b.id];
      const wait = Math.ceil(((world.hero.cds[b.id] ?? 0) / world.cooldownOf(b.id)) * 24) / 24;
      return { id: b.id, name: skill.name, icon: skill.icon, ultimate: skill.ultimate, wait, ready: wait <= 0 && world.hero.mp >= world.manaOf(b.id) };
    });
    const key = JSON.stringify(buttons);
    if (key !== this.buttonKey) {
      this.buttonKey = key;
      this.lastButtons = buttons;
    }
    return this.lastButtons;
  }

  /* ---------------------------------------------------------- lifecycle */

  attach(canvas: HTMLCanvasElement) {
    this.renderer = new Renderer(canvas);
    this.renderer.calm = !this.shakeOn;
    this.dress();
    this.last = performance.now();
    const frame = (now: number) => {
      this.raf = requestAnimationFrame(frame);
      this.tick(Math.min(0.1, (now - this.last) / 1000));
      this.last = now;
    };
    this.raf = requestAnimationFrame(frame);
    const onHide = () => {
      if (document.hidden) this.pause();
    };
    const onBlur = () => this.input.release();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("blur", onBlur);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    return () => {
      cancelAnimationFrame(this.raf);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("keydown", this.onKeyDown);
      window.removeEventListener("keyup", this.onKeyUp);
      this.sound.stopMusic();
      this.renderer = null;
    };
  }

  private dress() {
    if (!this.renderer) return;
    this.renderer.look = this.profile.look;
    this.renderer.nameplate = this.profile.name;
  }

  setMinimap(canvas: HTMLCanvasElement | null) {
    this.minimap = canvas;
  }

  resize(width: number, height: number, ratio: number, touch: boolean) {
    this.renderer?.resize(width, height, ratio, touch);
  }

  /** Advances one displayed frame. */
  tick(dt: number) {
    if (this.screen === "playing" || this.screen === "title") {
      this.debt = Math.min(this.debt + dt, 0.1);
      while (this.debt >= STEP) {
        this.debt -= STEP;
        this.world.update(STEP, this.input);
        this.drainEvents();
        if (this.screen !== "playing" && this.screen !== "title") break;
      }
      this.checkProgress(dt);
    } else if (this.screen === "card") {
      this.cardT -= dt;
      if (this.cardT <= 0) this.enterPlay();
    }
    if (this.toast && (this.toastT -= dt) <= 0) this.toast = null;

    if (this.renderer) {
      this.renderer.titled = this.screen === "title";
      this.renderer.draw(this.world, dt);
    }
    this.publishT -= dt;
    if (this.publishT <= 0) {
      this.publishT = 0.06;
      if (this.minimap && this.renderer) this.renderer.drawMinimap(this.minimap, this.world);
      this.publish();
    }
  }

  private drainEvents() {
    const { events } = this.world;
    if (!events.length) return;
    this.world.events = [];
    if (this.screen === "title") return;
    for (const event of events) {
      if (event.type === "sfx") {
        this.sound.play(event.name);
        if (event.name === "roar" && this.world.bossAwake) this.sound.startMusic(themeFor(this.world.floor).root, !this.world.stairsOpen);
      } else if (event.type === "toast") {
        this.toast = { id: performance.now(), text: event.text, tone: event.tone };
        this.toastT = 2.8;
      } else if (event.type === "cleared") {
        this.bonus = event.bonus;
        this.thorough = event.thorough;
        this.wait = 0.55;
      } else if (event.type === "armory") {
        this.show("armory");
      } else {
        this.recordBest();
        // The toll is taken at once, so closing the tab cannot dodge it.
        if (this.checkpoint) {
          this.checkpoint = { ...this.checkpoint, run: { ...this.checkpoint.run, score: Math.floor(this.checkpoint.run.score / 2) } };
          store(SAVE_KEY, this.checkpoint);
        }
        this.sound.stopMusic();
        this.wait = 1.25;
      }
    }
  }

  private checkProgress(dt: number) {
    if (this.screen !== "playing") return;
    const { world } = this;
    if (world.cleared) {
      if ((this.wait -= dt) > 0) return;
      this.recordBest();
      if (world.floor === FINAL_FLOOR) this.show("victory");
      else this.beginFloor(world.floor + 1, world.heroStats(), world.run);
    } else if (world.hero.dead) {
      if ((this.wait -= dt) <= 0) this.show("dead");
    } else if (world.pendingLevels > 0) {
      // Let the level-up burst play before the menu covers it.
      if ((this.levelT += dt) < 0.4) return;
      this.levelT = 0;
      world.texts = [];
      this.offers = world.offerBoons();
      if (this.offers.length) this.show("levelup");
      else world.pendingLevels = 0;
    }
  }

  private show(screen: Screen) {
    this.screen = screen;
    this.menuSince = performance.now();
    this.input.release();
    this.sound.duckMusic(screen !== "playing");
    this.publish();
  }

  private recordBest() {
    if (this.world.run.score <= this.best) return;
    this.best = this.world.run.score;
    store(BEST_KEY, this.best);
  }

  private guarded() {
    return performance.now() - this.menuSince < MENU_GUARD_MS;
  }

  /* ----------------------------------------------------------- the hero */

  editProfile = (patch: Partial<Profile>) => {
    const before = `${this.profile.cls}${this.profile.loadout}`;
    this.profile = sanitizeProfile({ ...this.profile, ...patch });
    store(HERO_KEY, this.profile);
    this.dress();
    // The hero standing in the title room shows the choice straight away.
    const choosing = this.screen === "title" || (this.screen === "creator" && this.creatorMode === "new");
    if (choosing && before !== `${this.profile.cls}${this.profile.loadout}`) this.world = this.titleWorld();
    this.publish();
  };

  /** Switches between the male and female hero, with a typical haircut if none was picked. */
  setBody = (body: number) => {
    const { look } = this.profile;
    if (look.body === body) return;
    const hair = look.hair === TYPICAL_HAIR[look.body] ? TYPICAL_HAIR[body] : look.hair;
    this.editProfile({ look: { ...look, body, hair } });
  };

  /** Picking a hero also puts on their usual clothes; face and hair stay. */
  setClass = (cls: ClassId) => {
    this.sound.unlock();
    this.sound.play("swap");
    this.editProfile({ cls, look: { ...this.profile.look, ...CLASSES[cls].look } });
  };

  /** Rolls a new name and outfit; the chosen weapons stay. */
  randomizeHero = () => {
    this.sound.unlock();
    this.sound.play("pick");
    this.editProfile({ name: randomName(), look: randomLook() });
  };

  openCreator = (mode: CreatorMode) => {
    if (this.screen === "dead" && this.guarded()) return;
    this.sound.unlock();
    this.creatorMode = mode;
    if (mode === "new") {
      this.sound.stopMusic();
      if (this.screen !== "title") this.world = this.titleWorld();
      this.toast = null;
    }
    this.show("creator");
  };

  leaveCreator = () => {
    if (this.screen !== "creator") return;
    this.show(this.creatorMode === "edit" ? "paused" : "title");
  };

  /* ------------------------------------------------------------ actions */

  private titleWorld() {
    return new World(1, 2074, newHeroStats(this.profile.cls, this.profile.loadout), freshRun());
  }

  private beginFloor(floor: number, hero: HeroStats, run: RunStats, seed = randomSeed()) {
    this.checkpoint = { floor, seed, hero: { ...hero, boons: { ...hero.boons }, loadout: [...hero.loadout] }, run: { ...run } };
    store(SAVE_KEY, this.checkpoint);
    this.world = new World(floor, seed, hero, { ...run });
    this.toast = null;
    this.offers = [];
    this.levelT = 0;
    this.debt = 0;
    this.cardT = CARD_TIME;
    this.sound.startMusic(themeFor(floor).root, false);
    this.show("card");
  }

  startRun = () => {
    if (this.screen !== "creator") return;
    this.sound.unlock();
    if (!this.profile.name.trim()) this.editProfile({ name: randomName() });
    this.bestAtStart = this.best;
    this.bonus = 0;
    this.beginFloor(1, newHeroStats(this.profile.cls, this.profile.loadout), freshRun());
  };

  /* -------------------------------------------------------- quick saves */

  /** Everything worth remembering about the moment. */
  private snapshotSave(): QuickSave {
    const { world } = this;
    return {
      when: Date.now(),
      floor: world.floor,
      seed: world.seed,
      hero: world.heroStats(),
      run: { ...world.run },
      openedChests: [...world.openedChests],
      urns: world.urns.map((u) => ({ ...u })),
      slain: world.slain,
      alive: world.monsters.map((m) => ({ kind: m.kind, x: m.x, y: m.y, hp: m.hp, state: m.state })),
      pickups: world.pickups.map((p) => ({ kind: p.kind, x: p.x, y: p.y, value: p.value })),
      hasKey: world.hasKey,
    } as QuickSave;
  }

  openSaves = () => {
    if (this.screen === "saves") return;
    this.menuFrom = this.screen === "paused" ? "paused" : "playing";
    this.show("saves");
  };

  /** Writes a save into the newest slot, dropping the oldest if they are full. */
  quickSave = () => {
    if (this.screen !== "playing" || this.world.hero.dead || this.world.cleared) return;
    const save = this.snapshotSave();
    // A save replaces the one for this floor; the rest keep their order.
    this.quicksaves = [save, ...this.quicksaves.filter((s) => s.floor !== save.floor)].slice(0, QUICKSAVE_MAX);
    store(QUICKSAVE_KEY, this.quicksaves);
    this.sound.play("pick");
    this.toast = { id: performance.now(), text: "Saved", tone: "good" };
    this.toastT = 1.6;
    this.publish();
  };

  /** Continues a run from a saved moment. */
  loadQuickSave = (index: number) => {
    if (this.screen !== "saves" && this.screen !== "title" && this.screen !== "paused") return;
    const save = this.quicksaves[index];
    if (!save) return;
    this.sound.unlock();
    this.bestAtStart = this.best;
    this.bonus = 0;
    this.beginFloor(save.floor, { ...save.hero, hp: Math.max(save.hero.hp, Math.round(save.hero.maxHp * 0.4)) }, save.run, save.seed);
    const world = this.world;
    world.openedChests = new Set(save.openedChests);
    world.urns = save.urns.map((u) => ({ ...u }));
    world.slain = save.slain;
    world.hasKey = save.hasKey;
    for (const m of save.alive) {
      const spot = world.blocked(m.x, m.y, 5) ? world.dungeon.start : m;
      const monster = world.spawn(m.kind as MonsterKind, spot.x, spot.y);
      monster.hp = Math.max(1, Math.round(m.hp));
      monster.maxHp = Math.max(monster.hp, monster.maxHp);
      monster.state = m.state === "sleep" ? "sleep" : "chase";
    }
    for (const p of save.pickups) world.drop(p.kind as "gem" | "coin" | "heart" | "potion" | "key", p.x, p.y, p.value, 0);
    // The floor card is skipped: you are back where you left off.
    this.cardT = 0;
    this.publish();
  };

  deleteQuickSave = (index: number) => {
    if (!this.quicksaves[index]) return;
    this.quicksaves.splice(index, 1);
    store(QUICKSAVE_KEY, this.quicksaves);
    this.publish();
  };

  /** Resumes from the last staircase, or retries the floor after a death. */  /** Resumes from the last staircase, or retries the floor after a death. */
  continueRun = () => {
    const c = this.checkpoint;
    if (!c) return this.openCreator("new");
    if (this.screen === "dead" && this.guarded()) return;
    this.sound.unlock();
    this.bestAtStart = this.best;
    this.bonus = 0;
    // Nobody should be trapped by a checkpoint reached on their last legs.
    const hero = { ...c.hero, hp: Math.max(c.hero.hp, Math.round(c.hero.maxHp * 0.7)), potions: Math.max(2, c.hero.potions) };
    this.beginFloor(c.floor, hero, c.run, c.seed);
  };

  /** Past the last boss the dungeons repeat, deeper and crueller. */
  goDeeper = () => {
    if (this.screen !== "victory" || this.guarded()) return;
    this.beginFloor(this.world.floor + 1, this.world.heroStats(), this.world.run);
  };

  private enterPlay() {
    this.bonus = 0;
    (document.activeElement as HTMLElement | null)?.blur?.();
    // At the start of a floor, a reminder that there is something to spend.
    const { points, sp } = this.world.hero;
    if (this.world.time === 0 && (points > 1 || sp > 0)) {
      const waiting = [sp && `${sp} skill`, points && `${points} status`].filter(Boolean).join(" and ");
      this.toast = { id: performance.now(), text: `${waiting} points to spend`, tone: "gold" };
      this.toastT = 2.8;
    }
    this.show("playing");
  }

  skipCard = () => {
    if (this.screen === "card" && !this.guarded()) this.enterPlay();
  };

  chooseBoon = (id: BoonId) => {
    if (this.screen !== "levelup" || this.guarded()) return;
    if (!this.offers.some((b) => b.id === id)) return;
    this.world.applyBoon(id);
    this.world.pendingLevels--;
    this.sound.play("pick");
    if (this.world.pendingLevels > 0) {
      this.offers = this.world.offerBoons();
      if (this.offers.length) {
        this.show("levelup");
        return;
      }
      this.world.pendingLevels = 0;
    }
    this.enterPlay();
  };

  equip = (slot: 0 | 1, id: WeaponId) => {
    if (this.screen !== "armory") return;
    this.world.equip(slot, id);
    // A retry of this floor should keep the weapons chosen here.
    if (this.checkpoint) {
      const { loadout } = this.world.hero;
      this.checkpoint = { ...this.checkpoint, hero: { ...this.checkpoint.hero, loadout: [...loadout], slot } };
      store(SAVE_KEY, this.checkpoint);
    }
    this.sound.play("swap");
    this.publish();
  };

  closeArmory = () => {
    if (this.screen === "armory") this.enterPlay();
  };

  /* ------------------------------------------------------ status points */

  private menuFrom: "playing" | "paused" = "playing";

  private openMenu(screen: "status" | "tree") {
    if (this.screen === "status" || this.screen === "tree") return this.show(screen);
    if (this.screen !== "playing" && this.screen !== "paused") return;
    if (this.world.hero.dead || this.world.cleared) return;
    this.menuFrom = this.screen;
    this.toast = null;
    this.show(screen);
  }

  openStatus = () => this.openMenu("status");
  closeSaves = () => {
    if (this.screen !== "saves") return;
    if (this.menuFrom === "paused") this.show("paused");
    else this.enterPlay();
  };
  openTree = () => this.openMenu("tree");

  closeStatus = () => {
    if (this.screen !== "status" && this.screen !== "tree") return;
    if (this.menuFrom === "paused") this.show("paused");
    else this.enterPlay();
  };

  spendStat = (id: StatId) => this.spend(this.world.addStat(id));
  learnNode = (id: string) => this.spend(this.world.learnNode(id));
  equipSkill = (skill: string, slot: number) => this.spend(this.world.equipSkill(skill, slot));
  resetStats = () => {
    this.world.resetStats();
    this.spend(true);
  };
  resetTree = () => {
    this.world.resetTree();
    this.spend(true);
  };

  private spend(done: boolean) {
    this.sound.play(done ? "learn" : "denied");
    if (!done) return;
    // Choices made before gaining a level on this floor also survive a retry.
    const c = this.checkpoint;
    const { hero } = this.world;
    if (c && c.hero.level === hero.level) {
      const { points, stats, sp, nodes, equipped, ult } = hero;
      const grown = (pool: "hp" | "mp") =>
        allNodes(hero.cls).reduce((sum, n) => sum + (n.mods?.[pool] ?? 0) * ((nodes[n.id] ?? 0) - (c.hero.nodes[n.id] ?? 0)), 0);
      const maxHp = c.hero.maxHp + (stats.vit - c.hero.stats.vit) * 8 + grown("hp");
      const maxMp = c.hero.maxMp + (stats.int - c.hero.stats.int) * 3 + grown("mp");
      this.checkpoint = {
        ...c,
        hero: {
          ...c.hero, points, stats, sp, nodes: { ...nodes }, equipped: [...equipped], ult, maxHp, maxMp,
          hp: Math.min(maxHp, c.hero.hp), mp: Math.min(maxMp, c.hero.mp),
        },
      };
      store(SAVE_KEY, this.checkpoint);
    }
    this.publish();
  }

  pause = () => {
    if (this.screen === "playing" && !this.world.hero.dead && !this.world.cleared) this.show("paused");
  };

  resume = () => {
    if (this.screen === "paused") this.enterPlay();
  };

  toTitle = () => {
    this.recordBest();
    this.sound.stopMusic();
    this.world = this.titleWorld();
    this.toast = null;
    this.show("title");
  };

  toggleMute = () => {
    this.sound.unlock();
    this.sound.setMuted(!this.sound.muted);
    this.savePrefs();
  };

  toggleShake = () => {
    this.shakeOn = !this.shakeOn;
    if (this.renderer) this.renderer.calm = !this.shakeOn;
    this.savePrefs();
  };

  private savePrefs() {
    store(PREFS_KEY, { muted: this.sound.muted, shake: this.shakeOn });
    this.publish();
  }

  /** Mouse support: hold the left button to attack toward the pointer. */
  mouseAim(stageX: number, stageY: number) {
    if (this.renderer) this.input.mouseAim = this.renderer.aimFrom(this.world, stageX, stageY);
  }

  /* ----------------------------------------------------------- keyboard */

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Typing a name must not steer, mute or pause.
    if (e.target instanceof HTMLInputElement) {
      if (e.key === "Enter" || e.key === "Escape") e.target.blur();
      return;
    }
    if (e.code === "KeyM" && !e.repeat) {
      this.toggleMute();
      return;
    }
    if (this.screen === "playing") {
      if ((e.code === "Escape" || e.code === "KeyP") && !e.repeat) {
        e.preventDefault();
        this.pause();
      } else if (e.code === "KeyC" && !e.repeat) {
        this.openStatus();
      } else if (e.code === "KeyT" && !e.repeat) {
        this.openTree();
      } else if (e.code === "F5" && !e.repeat) {
        e.preventDefault();
        this.quickSave();
      } else if (this.input.keyDown(e.code, e.repeat)) e.preventDefault();
      return;
    }
    // A key still held from the fight must not press whatever button has focus.
    if (e.repeat && (e.code === "Space" || e.code === "Enter")) {
      e.preventDefault();
      return;
    }
    if (e.repeat) return;
    const back = e.code === "Escape";
    if (this.screen === "saves" && (back || e.code === "KeyQ")) {
      this.closeSaves();
    } else if (this.screen === "paused" && (back || e.code === "KeyP")) {
      e.preventDefault();
      this.resume();
    } else if (this.screen === "card" && (back || e.code === "Space" || e.code === "Enter")) {
      e.preventDefault();
      this.skipCard();
    } else if (this.screen === "creator" && back) {
      this.leaveCreator();
    } else if ((this.screen === "status" && (back || e.code === "KeyC")) || (this.screen === "tree" && (back || e.code === "KeyT"))) {
      this.closeStatus();
    } else if (this.screen === "paused" && e.code === "KeyC") {
      this.openStatus();
    } else if (this.screen === "paused" && e.code === "KeyT") {
      this.openTree();
    } else if (this.screen === "saves" && (back || e.code === "KeyQ")) {
      this.closeSaves();
    } else if (this.screen === "armory" && back) {
      this.closeArmory();
    } else if (this.screen === "levelup") {
      const slot = ["Digit1", "Digit2", "Digit3", "Numpad1", "Numpad2", "Numpad3"].indexOf(e.code) % 3;
      if (slot >= 0 && this.offers[slot]) this.chooseBoon(this.offers[slot].id);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.input.keyUp(e.code);
    if (this.screen === "playing" && e.code === "Space") e.preventDefault();
  };
}
