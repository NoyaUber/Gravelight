/**
 * Every active skill and ultimate. The eighteen weapon skills are the basic
 * moves; the rest are built from a handful of shapes so each branch of a
 * skill tree can play differently.
 */

import { SKILLS, target } from "./skills";
import type { Mods } from "./mods";
import type { Shot, World } from "./world";

export interface Ability {
  id: string;
  name: string;
  /** What it does, and what higher ranks add. */
  text: string;
  mana: number;
  cooldown: number;
  ultimate: boolean;
  /** Sprite name for its icon. */
  icon: string;
  /** Returns false when there was nothing to use it on; nothing is spent then. */
  cast: (world: World, rank: number) => boolean;
}

export const ELEMENTS = {
  steel: "#c8c4bd", holy: "#f5cb5c", fire: "#e8803a", ice: "#a6f5ff", storm: "#6fa8ff",
  poison: "#7fc95a", blood: "#cf3b40", shadow: "#bd8ee8", wind: "#b4de6c",
} as const;
type Element = keyof typeof ELEMENTS;

/** Damage grows with rank. */
const tier = (rank: number) => [1, 1.35, 1.75][rank - 1];

/** Lasting effects. Burn and poison are damage per second, as a share of skill power. */
interface Status {
  stun?: number;
  freeze?: number;
  burn?: number;
  poison?: number;
}
const status = (world: World, s: Status = {}) => ({
  stun: s.stun,
  freeze: s.freeze,
  burn: s.burn ? s.burn * world.skillPower : undefined,
  poison: s.poison ? s.poison * world.skillPower : undefined,
});

type Cast = Ability["cast"];

/** A burst around the hero, optionally repeated. */
const nova = (o: { r: number; dmg: number; color: Element; push?: number; hit?: Status; waves?: number; heal?: number }): Cast =>
  (world, rank) => {
    const h = world.hero;
    const burst = (i: number) => {
      world.blast(h.x, h.y, o.r * (1 + 0.1 * (rank - 1)) + i * 8, world.skillPower * o.dmg * tier(rank), { push: o.push ?? 140, ...status(world, o.hit) }, ELEMENTS[o.color]);
      world.shake = Math.max(world.shake, 3);
      world.sfx(o.color === "ice" ? "freeze" : "boom");
    };
    burst(0);
    world.repeat(0.28, (o.waves ?? 1) - 1, (i) => burst(i + 1), 0.28);
    if (o.heal) world.heal(h.maxHp * o.heal * tier(rank));
    return true;
  };

/** Projectiles: a narrow volley, a wide fan, or a full ring when spread is a circle. */
const volley = (o: {
  kind: Shot["kind"]; count: number; dmg: number; add?: number; spread?: number; speed?: number; life?: number; r?: number;
  pierce?: number; splash?: number; hit?: Status; waves?: number;
}): Cast =>
  (world, rank) => {
    const h = world.hero;
    world.aim(170, world.pointer, true);
    const base = Math.atan2(h.faceY, h.faceX);
    const count = o.count + (o.add ?? 0) * (rank - 1);
    const ring = (o.spread ?? 0) >= 6;
    const fire = (wave: number) => {
      for (let i = 0; i < count; i++) {
        const a = ring ? (i / count) * Math.PI * 2 + wave * 0.35 : base + (count > 1 ? i / (count - 1) - 0.5 : 0) * (o.spread ?? 0);
        const speed = o.speed ?? 240;
        world.shots.push({
          x: h.x + Math.cos(a) * 8, y: h.y - 2 + Math.sin(a) * 8, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
          r: o.r ?? 4, dmg: world.skillPower * o.dmg * tier(rank), foe: false, life: o.life ?? 0.65, kind: o.kind,
          pierce: o.pierce, push: 90, splash: o.splash, splashShare: 0.7, ...status(world, o.hit),
        });
      }
      world.sfx(o.kind === "arrow" || o.kind === "frost" ? "shoot" : o.kind === "fire" ? "bolt" : "cleave");
    };
    fire(0);
    world.repeat(0.22, (o.waves ?? 1) - 1, (i) => fire(i + 1), 0.22);
    return true;
  };

/** Many strikes falling over an area, or straight onto whoever is in sight. */
const rain = (o: {
  count: number; area: number; radius: number; dmg: number; fx: "meteor" | "arrowfall" | "pillar" | "thunder" | "lancefall";
  color: Element; every: number; add?: number; hit?: Status; hunt?: boolean;
}): Cast =>
  (world, rank) => {
    const spot = target(world, 170);
    const count = o.count + (o.add ?? 0) * (rank - 1);
    const delay = o.fx === "meteor" ? 0.55 : o.fx === "thunder" ? 0.08 : 0.18;
    world.sfx("ult");
    world.repeat(o.every, count, (i) => {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * o.area;
      let x = spot.x + Math.cos(a) * d;
      let y = spot.y + Math.sin(a) * d;
      if (o.hunt) {
        const foes = world.foesNear(world.hero.x, world.hero.y, 180);
        if (foes.length) ({ x, y } = foes[i % foes.length]);
      }
      world.fx.push({ kind: o.fx, x, y, t: 0, dur: Math.max(0.16, delay), r: o.radius });
      world.after(delay, () => {
        world.blast(x, y, o.radius, world.skillPower * o.dmg * tier(rank), { push: 60, ...status(world, o.hit) }, ELEMENTS[o.color]);
        world.shake = Math.max(world.shake, o.fx === "meteor" ? 4 : 2);
        if (i % 3 === 0) world.sfx(o.fx === "thunder" ? "zap" : o.fx === "arrowfall" ? "smash" : "boom");
      });
    });
    return true;
  };

/** A charge along the aim, with an optional burst where it ends. */
const rush = (o: { dmg: number; stun?: number; burst?: number; color: Element }): Cast =>
  (world, rank) => {
    const h = world.hero;
    world.aim(130, world.pointer);
    h.rush = { t: 0.26, dx: h.faceX, dy: h.faceY, dmg: world.skillPower * o.dmg * tier(rank), stun: o.stun ?? 0, hit: new Set() };
    h.invuln = Math.max(h.invuln, 0.4);
    world.sfx("dash");
    if (o.burst) {
      world.after(0.28, () => {
        world.blast(h.x, h.y, 52, world.skillPower * o.burst! * tier(rank), { push: 220, stun: 0.8 }, ELEMENTS[o.color]);
        world.shake = 5;
        world.sfx("boom");
      });
    }
    return true;
  };

/** A temporary blessing. Higher ranks last longer and give more. */
const buff = (o: { dur: number; mods: Mods; color: Element; heal?: number; stun?: number; dmg?: number }): Cast =>
  (world, rank) => {
    const h = world.hero;
    const scaled: Mods = {};
    for (const [key, value] of Object.entries(o.mods)) scaled[key as keyof Mods] = Math.round(value * (1 + 0.25 * (rank - 1)));
    world.addBuff(o.dur + (rank - 1), scaled, ELEMENTS[o.color]);
    if (o.heal) world.heal(h.maxHp * o.heal * tier(rank));
    world.blast(h.x, h.y, 44, world.skillPower * (o.dmg ?? 0.4) * tier(rank), { push: 160, stun: o.stun }, ELEMENTS[o.color]);
    world.sfx("guard");
    return true;
  };

/** A patch of ground that keeps working for a while. */
const field = (o: {
  at: "self" | "target"; r: number; dur: number; color: Element; dmg?: number; every?: number; pull?: number;
  hit?: Status; heal?: number; mana?: number; follow?: boolean; end?: number;
}): Cast =>
  (world, rank) => {
    const h = world.hero;
    const spot = o.at === "self" ? { x: h.x, y: h.y } : target(world, 150);
    const r = o.r + (rank - 1) * 6;
    world.fields.push({
      x: spot.x, y: spot.y, r, t: 0, dur: o.dur + (rank - 1) * 0.5, every: o.every ?? 0.5, next: 0,
      dmg: world.skillPower * (o.dmg ?? 0) * tier(rank), color: ELEMENTS[o.color], pull: o.pull, follow: o.follow,
      heal: o.heal ? o.heal * h.maxHp * tier(rank) : undefined, mana: o.mana ? o.mana * tier(rank) : undefined,
      ...status(world, o.hit),
    });
    if (o.end) {
      world.after(o.dur + (rank - 1) * 0.5, () => {
        world.blast(spot.x, spot.y, r + 10, world.skillPower * o.end! * tier(rank), { push: 260, stun: 0.6 }, ELEMENTS[o.color]);
        world.shake = 6;
        world.sfx("boom");
      });
    }
    world.sfx(o.color === "ice" ? "freeze" : "cast");
    return true;
  };

/** Weapons of light that circle the hero and cut whatever they touch. */
const orbit = (o: { count: number; dur: number; dmg: number; r: number; color: Element; add?: number }): Cast =>
  (world, rank) => {
    world.hero.blades = {
      t: o.dur + (rank - 1), count: o.count + (o.add ?? 1) * (rank - 1), dmg: world.skillPower * o.dmg * tier(rank), r: o.r, color: ELEMENTS[o.color],
    };
    world.sfx("cast");
    return true;
  };

/** A turret or familiar that shoots the nearest foe on its own. */
const sentry = (o: { dur: number; every: number; dmg: number; kind: Shot["kind"]; color: Element; hit?: Status; count?: number }): Cast =>
  (world, rank) => {
    const h = world.hero;
    const count = o.count ?? 1;
    for (let i = 0; i < count; i++) {
      let x = h.x + (i - (count - 1) / 2) * 26;
      if (world.blocked(x, h.y, 5)) x = h.x;
      world.fields.push({
        x, y: h.y, r: 8, t: 0, dur: o.dur + (rank - 1), every: o.every, next: 0.2, color: ELEMENTS[o.color],
        dmg: world.skillPower * o.dmg * tier(rank), shoot: o.kind, ...status(world, o.hit),
      });
    }
    world.sfx("cast");
    return true;
  };

/** Instant lines of force that strike everything along them. */
const beam = (o: { length: number; width: number; dmg: number; color: Element; hit?: Status; lines?: number; spread?: number }): Cast =>
  (world, rank) => {
    const h = world.hero;
    world.aim(o.length, world.pointer, true);
    const base = Math.atan2(h.faceY, h.faceX);
    const lines = o.lines ?? 1;
    const width = o.width + (rank - 1) * 3;
    for (let i = 0; i < lines; i++) {
      const a = base + (i - (lines - 1) / 2) * (o.spread ?? 0.4);
      world.line(a, o.length, width, world.skillPower * o.dmg * tier(rank), status(world, o.hit), ELEMENTS[o.color]);
    }
    world.shake = 5;
    world.sfx("zap");
    return true;
  };

/** Leap to a spot and crash down. */
const leap = (o: { r: number; dmg: number; color: Element; stun?: number; hit?: Status }): Cast =>
  (world, rank) => {
    const h = world.hero;
    const spot = target(world, 140);
    h.leap = { t: 0, dur: 0.7, from: { x: h.x, y: h.y }, to: spot };
    h.invuln = Math.max(h.invuln, 1);
    world.sfx("ult");
    world.after(0.7, () => {
      world.blast(h.x, h.y, o.r + (rank - 1) * 8, world.skillPower * o.dmg * tier(rank), { push: 260, ...status(world, { stun: o.stun, ...o.hit }) }, ELEMENTS[o.color]);
      world.shake = 6;
      world.sfx("boom");
    });
    return true;
  };

/** Strikes every foe in sight at once. */
const reap = (o: { dmg: number; color: Element; hit?: Status }): Cast =>
  (world, rank) => {
    const h = world.hero;
    const foes = world.foesNear(h.x, h.y, 190);
    if (!foes.length) return false;
    for (const m of foes) {
      world.slash(m.x, m.y);
      world.hurtMonster(m, world.skillPower * o.dmg * tier(rank), status(world, o.hit));
      world.puff(m.x, m.y, ELEMENTS[o.color], 8);
    }
    h.invuln = Math.max(h.invuln, 0.6);
    world.shake = 5;
    world.sfx("ult");
    return true;
  };

export const ABILITIES: Record<string, Ability> = {};

function add(id: string, name: string, glyph: string, color: Element, mana: number, cooldown: number, text: string, cast: Cast, ultimate = false) {
  ABILITIES[id] = { id, name, text, mana, cooldown, ultimate, icon: `sk-${glyph}-${color}`, cast };
}
const ult = (id: string, name: string, glyph: string, color: Element, cooldown: number, text: string, cast: Cast) =>
  add(id, name, glyph, color, 0, cooldown, text, cast, true);

// The basic weapon moves keep their own pictures and rank notes.
for (const [weapon, set] of Object.entries(SKILLS)) {
  set.forEach((skill, i) => {
    const id = `${weapon}${i}`;
    ABILITIES[id] = {
      id, name: skill.name, mana: skill.mana, cooldown: skill.cooldown, ultimate: i === 2, icon: `${weapon}-${i}`, cast: skill.cast,
      text: `${skill.text[0]} Rank 2: ${skill.text[1]} Rank 3: ${skill.text[2]}`,
    };
  });
}

const MORE = "Higher ranks hit harder.";

/* Knight */
add("radiant", "Radiant Burst", "nova", "holy", 14, 7, `A ring of holy light that stuns for 1s. ${MORE}`, nova({ r: 46, dmg: 1.7, color: "holy", hit: { stun: 1 } }));
add("warcry", "War Cry", "buff", "blood", 14, 14, "Shout: foes stagger, and for 6s you hit 20% harder and faster. Lasts longer with rank.", buff({ dur: 6, mods: { power: 20, haste: 20 }, color: "blood", stun: 0.8 }));
add("bladeorbit", "Spirit Blades", "orbit", "ice", 16, 13, "Three spirit swords circle you for 6s. Each rank adds a blade.", orbit({ count: 3, dur: 6, dmg: 0.55, r: 30, color: "ice" }));
ult("sanctuary", "Sacred Ground", "field", "holy", 36, "Consecrate the floor for 6s: foes burn in the light and you heal.", field({ at: "self", r: 56, dur: 6, color: "holy", dmg: 0.9, heal: 0.025, hit: { stun: 0.15 } }));
ult("judgment", "Judgment", "rain", "holy", 36, "Pillars of light fall on every foe in sight. More pillars with rank.", rain({ count: 9, add: 3, area: 60, radius: 24, dmg: 2.2, fx: "pillar", color: "holy", every: 0.16, hunt: true, hit: { stun: 0.4 } }));
ult("charge", "King's Charge", "rush", "blood", 30, "Run down everything in a line, then burst with royal fury.", rush({ dmg: 3.5, stun: 1, burst: 4.5, color: "holy" }));
ult("sunbreaker", "Sunbreaker", "beam", "holy", 34, "Three blades of sunlight carve across the hall.", beam({ length: 190, width: 14, dmg: 5, color: "holy", lines: 3, spread: 0.45 }));

/* Lancer */
add("javelin", "Javelin", "fan", "steel", 10, 4, `Hurl a heavy spear that skewers a whole line. ${MORE}`, volley({ kind: "lance", count: 1, dmg: 2.6, speed: 290, pierce: 99, r: 6 }));
add("thunderthrust", "Storm Thrust", "beam", "storm", 14, 6, `A lance of lightning straight ahead that stuns. ${MORE}`, beam({ length: 130, width: 10, dmg: 2.2, color: "storm", hit: { stun: 0.6 } }));
add("tailwind", "Tailwind", "buff", "wind", 12, 13, "For 6s run 30% faster and strike double more often.", buff({ dur: 6, mods: { speed: 30, crit: 20, haste: 15 }, color: "wind" }));
ult("dragoncoil", "Dragon Coil", "orbit", "fire", 34, "Six burning spears whirl around you for 7s.", orbit({ count: 6, dur: 7, dmg: 1.1, r: 40, color: "fire" }));
ult("spearrain", "Spear Rain", "rain", "steel", 34, "A forest of spears drops on one spot.", rain({ count: 22, add: 6, area: 52, radius: 20, dmg: 2.6, fx: "lancefall", color: "steel", every: 0.08 }));
ult("heaven", "Heaven's Wrath", "rain", "storm", 36, "Lightning hunts every foe you can see.", rain({ count: 12, add: 3, area: 70, radius: 18, dmg: 2.3, fx: "thunder", color: "storm", every: 0.14, hunt: true, hit: { stun: 0.5 } }));
ult("cyclone", "Cyclone", "field", "wind", 32, "A whirlwind drags foes in, shreds them, then flings them out.", field({ at: "target", r: 58, dur: 3.5, color: "wind", dmg: 0.8, every: 0.3, pull: 90, end: 4 }));

/* Berserker */
add("magma", "Magma Cleave", "fan", "fire", 13, 5, `Three waves of flame that leave foes burning. ${MORE}`, volley({ kind: "crescent", count: 3, spread: 0.8, dmg: 1.2, speed: 170, life: 0.55, r: 9, pierce: 99, hit: { burn: 0.4 } }));
add("roar", "Battle Roar", "nova", "blood", 12, 11, "A roar that stuns everything near for 1.8s. Stronger with rank.", buff({ dur: 4, mods: { armor: 20 }, color: "blood", stun: 1.8, dmg: 0.8 }));
add("bloodpact", "Blood Pact", "buff", "blood", 16, 16, "For 7s every kill heals you and your blows grow heavier.", buff({ dur: 7, mods: { leech: 10, power: 20, recovery: 3 }, color: "blood" }));
ult("tornado", "Axe Tornado", "orbit", "steel", 34, "Four great axes orbit you for 6s, cleaving all they meet.", orbit({ count: 4, dur: 6, dmg: 1.6, r: 36, color: "steel" }));
ult("volcano", "Volcano", "rain", "fire", 40, "Molten rock erupts around your mark and sets it alight.", rain({ count: 8, add: 2, area: 58, radius: 28, dmg: 2.6, fx: "meteor", color: "fire", every: 0.2, hit: { burn: 0.5 } }));
ult("titan", "Titan Leap", "leap", "fire", 30, "Leap high and crack the earth where you land.", leap({ r: 66, dmg: 7, color: "fire", stun: 1.6 }));
ult("earthshatter", "Earthshatter", "beam", "fire", 34, "Split the ground in five directions.", beam({ length: 150, width: 11, dmg: 4.5, color: "fire", lines: 5, spread: 0.5, hit: { stun: 1 } }));

/* Assassin */
add("smoke", "Smoke Bomb", "field", "shadow", 12, 11, "A cloud that confuses foes inside it, holding them still.", field({ at: "self", r: 44, dur: 3, color: "shadow", dmg: 0.25, hit: { stun: 0.6 } }));
add("knifering", "Knife Ring", "ring", "steel", 13, 6, `Knives fly in every direction. ${MORE}`, volley({ kind: "knife", count: 12, add: 3, spread: 6.3, dmg: 0.85, life: 0.4, r: 3 }));
add("clone", "Shadow Clone", "sentry", "shadow", 18, 14, "Leave a shadow behind that throws knives for 6s.", sentry({ dur: 6, every: 0.35, dmg: 0.6, kind: "knife", color: "shadow" }));
ult("plague", "Plague", "field", "poison", 34, "A wide green fog that rots everything in it.", field({ at: "target", r: 62, dur: 7, color: "poison", dmg: 0.4, hit: { poison: 1.1 } }));
ult("nightfall", "Nightfall", "buff", "shadow", 36, "Become the night: for 8s far faster, deadlier and hard to hurt.", buff({ dur: 8, mods: { haste: 40, crit: 35, speed: 25, armor: 30 }, color: "shadow", dmg: 2 }));
ult("blossom", "Death Blossom", "ring", "blood", 32, "Three expanding blooms of blades.", volley({ kind: "knife", count: 18, add: 4, spread: 6.3, dmg: 1.2, life: 0.55, r: 3.5, pierce: 2, waves: 3 }));
ult("reaper", "Reaper's Mark", "blink", "blood", 34, "Every foe you can see is cut down at the same instant.", reap({ dmg: 6, color: "blood" }));

/* Ranger */
add("explosive", "Explosive Shot", "fan", "fire", 14, 6, `An arrow that bursts into flame on impact. ${MORE}`, volley({ kind: "fire", count: 1, dmg: 2.2, speed: 260, r: 4, splash: 34, hit: { burn: 0.35 } }));
add("trap", "Hunter's Trap", "field", "poison", 13, 9, "Drop a snare patch that poisons and holds whatever steps in.", field({ at: "self", r: 34, dur: 7, color: "poison", dmg: 0.3, hit: { poison: 0.5, stun: 0.3 } }));
add("eagle", "Eagle Eye", "buff", "holy", 14, 15, "For 7s arrows fly farther and hit double far more often.", buff({ dur: 7, mods: { crit: 30, reach: 40, haste: 20 }, color: "holy" }));
ult("blizzard", "Blizzard", "field", "ice", 36, "A freezing storm that stops foes in their tracks.", field({ at: "target", r: 66, dur: 5, color: "ice", dmg: 0.9, every: 0.45, hit: { freeze: 0.7 } }));
ult("phoenix", "Phoenix Arrow", "fan", "fire", 30, "Loose a great firebird that burns through everything.", volley({ kind: "crescent", count: 1, dmg: 7, speed: 190, life: 1.1, r: 18, pierce: 99, hit: { burn: 1 } }));
ult("falcon", "Falcon Guard", "sentry", "wind", 36, "Two familiars hunt at your side for 9s.", sentry({ dur: 9, every: 0.3, dmg: 0.75, kind: "arrow", color: "wind", count: 2 }));
ult("starpiercer", "Star Piercer", "beam", "storm", 32, "One shot of starlight that pierces the whole hall.", beam({ length: 260, width: 16, dmg: 9, color: "storm", hit: { stun: 0.8 } }));

/* Mage */
add("fireball", "Fireball", "fan", "fire", 14, 4, `A ball of flame that explodes and burns. ${MORE}`, volley({ kind: "fire", count: 1, dmg: 2.3, speed: 200, life: 0.8, r: 6, splash: 40, hit: { burn: 0.4 } }));
add("frostnova", "Frost Nova", "nova", "ice", 18, 9, "Freeze everything around you for 1.6s.", nova({ r: 50, dmg: 1.3, color: "ice", hit: { freeze: 1.6 }, push: 40 }));
add("manawell", "Mana Well", "field", "storm", 8, 18, "A glowing well: stand in it to regain mana and health.", field({ at: "self", r: 30, dur: 7, color: "storm", mana: 6, heal: 0.015 }));
ult("thunderstorm", "Thunderstorm", "rain", "storm", 34, "The sky breaks open over your mark.", rain({ count: 18, add: 5, area: 62, radius: 23, dmg: 2.5, fx: "thunder", color: "storm", every: 0.14, hit: { stun: 0.3 } }));
ult("timestop", "Time Stop", "nova", "ice", 42, "Every foe in reach stands frozen for 3.5s.", nova({ r: 190, dmg: 1.5, color: "ice", hit: { freeze: 3.5 }, push: 0 }));
ult("absolute", "Absolute Zero", "field", "ice", 38, "A field of deathly cold that follows you.", field({ at: "self", r: 58, dur: 6, color: "ice", dmg: 1.1, follow: true, hit: { freeze: 0.6 } }));
ult("blackhole", "Black Hole", "field", "shadow", 36, "Swallow foes into one point, then collapse it.", field({ at: "target", r: 64, dur: 3, color: "shadow", dmg: 0.9, every: 0.3, pull: 130, end: 6 }));

/* Wanderer */
add("secondwind", "Second Wind", "buff", "wind", 16, 18, "Catch your breath: heal and move faster for 4s.", buff({ dur: 4, mods: { speed: 25 }, color: "wind", heal: 0.18 }));
ult("resolve", "Hero's Resolve", "buff", "holy", 40, "For 8s everything about you is better.", buff({ dur: 8, mods: { power: 35, skill: 35, haste: 25, armor: 25, speed: 15 }, color: "holy", dmg: 2.5 }));
