/** Status points buy the five stats. Also here: the three basic moves of every weapon. */

import type { WeaponId } from "./weapons";
import type { Monster, World } from "./world";

export const POINTS_PER_LEVEL = 3;
export const STARTING_POINTS = 3;

export type StatId = "str" | "vit" | "def" | "agi" | "int";
export type Stats = Record<StatId, number>;
export const STAT_MAX = 30;

export const STATS: Array<{ id: StatId; name: string; icon: string; text: string }> = [
  { id: "str", name: "Strength", icon: "sword", text: "+4% weapon and skill damage" },
  { id: "vit", name: "Vitality", icon: "heart", text: "+8 max health" },
  { id: "def", name: "Defense", icon: "shield", text: "Monsters hurt you less" },
  { id: "agi", name: "Agility", icon: "boot", text: "Faster feet and hands, more double hits" },
  { id: "int", name: "Intellect", icon: "orb", text: "+3 max mana, +4% skill and firebolt damage" },
];

/** Share of damage that defense lets through; each point is worth a little less than the last. */
export const defenseFactor = (def: number) => 100 / (100 + 5 * def);

export interface SkillDef {
  name: string;
  /** What each rank does. */
  text: [string, string, string];
  mana: number;
  cooldown: number;
  /** Returns false when there was nothing to use it on; nothing is spent then. */
  cast: (world: World, rank: number) => boolean;
}

const by = <T,>(rank: number, values: [T, T, T]) => values[rank - 1];

/** Where an aimed skill lands: under the pointer, on the nearest foe, or straight ahead. */
export function target(world: World, range: number) {
  const h = world.hero;
  const pointer = world.pointer;
  let dx = h.faceX * range * 0.55;
  let dy = h.faceY * range * 0.55;
  if (pointer) {
    dx = pointer.x;
    dy = pointer.y;
  } else {
    const foe = world.nearestFoe(h.x, h.y, range);
    if (foe) {
      dx = foe.x - h.x;
      dy = foe.y - h.y;
    }
  }
  const d = Math.hypot(dx, dy) || 1;
  // Walk back toward the hero until the spot is open ground.
  for (let reach = Math.min(d, range); reach > 0; reach -= 6) {
    const x = h.x + (dx / d) * reach;
    const y = h.y + (dy / d) * reach;
    if (!world.blocked(x, y, 5)) return { x, y };
  }
  return { x: h.x, y: h.y };
}

const away = (m: Monster, x: number, y: number, push: number) => ({ dx: m.x - x, dy: m.y - y, push });

export const SKILLS: Record<WeaponId, [SkillDef, SkillDef, SkillDef]> = {
  sword: [
    {
      name: "Crescent Wave",
      text: ["A flying slash cuts through everything ahead.", "A wider wave that hits 30% harder.", "Three waves at once."],
      mana: 12,
      cooldown: 4,
      cast(world, rank) {
        world.aim(150, world.pointer, true);
        const h = world.hero;
        const base = Math.atan2(h.faceY, h.faceX);
        const waves = rank === 3 ? 3 : 1;
        for (let i = 0; i < waves; i++) {
          const a = base + (i - (waves - 1) / 2) * 0.38;
          world.shots.push({
            x: h.x + Math.cos(a) * 8, y: h.y - 2 + Math.sin(a) * 8, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200,
            r: by(rank, [9, 11, 11]), dmg: world.skillPower * by(rank, [1.7, 2.2, 2.2]), foe: false, life: 0.75, kind: "crescent", pierce: 99, push: 120,
          });
        }
        world.sfx("cleave");
        return true;
      },
    },
    {
      name: "Bulwark",
      text: ["For 3s take 70% less damage and hurl attackers back.", "Lasts 4s and heals 10% of your health.", "Lasts 5s and heals 20% of your health."],
      mana: 14,
      cooldown: 11,
      cast(world, rank) {
        const h = world.hero;
        h.guardT = by(rank, [3, 4, 5]);
        if (rank > 1) world.heal(h.maxHp * by(rank, [0, 0.1, 0.2]));
        world.blast(h.x, h.y, 34, world.skillPower * 0.6, { push: 220, stun: 0.5 }, "#f5cb5c");
        world.sfx("guard");
        return true;
      },
    },
    {
      name: "Blade Storm",
      text: ["Become an untouchable whirl of steel for 2.5s.", "3s, and every hit is 30% stronger.", "3.5s, and every hit is 60% stronger."],
      mana: 0,
      cooldown: 38,
      cast(world, rank) {
        const h = world.hero;
        h.spinT = by(rank, [2.5, 3, 3.5]);
        h.spinPower = by(rank, [0.8, 1.05, 1.3]);
        h.invuln = Math.max(h.invuln, h.spinT);
        world.sfx("ult");
        return true;
      },
    },
  ],
  spear: [
    {
      name: "Skewer Rush",
      text: ["Charge ahead, running through all in your path.", "Hits 35% harder.", "Hits 70% harder and stuns."],
      mana: 11,
      cooldown: 4,
      cast(world, rank) {
        world.aim(130, world.pointer);
        const h = world.hero;
        h.rush = { t: 0.24, dx: h.faceX, dy: h.faceY, dmg: world.skillPower * by(rank, [1.9, 2.6, 3.2]), stun: rank === 3 ? 0.9 : 0, hit: new Set() };
        h.invuln = Math.max(h.invuln, 0.34);
        world.sfx("dash");
        return true;
      },
    },
    {
      name: "Sweeping Guard",
      text: ["Sweep the shaft around you: push foes away and stun 1s.", "Reaches farther and stuns 1.4s.", "Reaches farther still and stuns 1.8s."],
      mana: 14,
      cooldown: 8,
      cast(world, rank) {
        const h = world.hero;
        world.blast(h.x, h.y, by(rank, [46, 54, 62]), world.skillPower * by(rank, [1.2, 1.6, 2]), { push: 290, stun: by(rank, [1, 1.4, 1.8]) }, "#f4ecd8");
        world.sfx("cleave");
        return true;
      },
    },
    {
      name: "Skyfall",
      text: ["Leap out of reach and crash down in a ring of spears.", "A wider crash that hits 35% harder.", "Wider again, 70% harder."],
      mana: 0,
      cooldown: 32,
      cast(world, rank) {
        const h = world.hero;
        const spot = target(world, 130);
        const from = { x: h.x, y: h.y };
        h.leap = { t: 0, dur: 0.75, from, to: spot };
        h.invuln = Math.max(h.invuln, 1);
        world.sfx("ult");
        world.after(0.75, () => {
          world.blast(h.x, h.y, by(rank, [48, 56, 64]), world.skillPower * by(rank, [4.4, 5.9, 7.5]), { push: 240, stun: 1 }, "#f5cb5c");
          const spears = by(rank, [8, 10, 14]);
          for (let i = 0; i < spears; i++) {
            const a = (i / spears) * Math.PI * 2;
            world.shots.push({
              x: h.x, y: h.y - 2, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230,
              r: 4, dmg: world.skillPower * 1.4, foe: false, life: 0.5, kind: "lance", pierce: 99, push: 80,
            });
          }
          world.shake = 6;
          world.sfx("boom");
        });
        return true;
      },
    },
  ],
  axe: [
    {
      name: "Ground Slam",
      text: ["Shatter the floor around you and stun for 0.9s.", "Wider and 30% harder.", "Wider again and 65% harder."],
      mana: 12,
      cooldown: 5,
      cast(world, rank) {
        const h = world.hero;
        world.blast(h.x, h.y, by(rank, [44, 52, 60]), world.skillPower * by(rank, [2, 2.6, 3.3]), { push: 150, stun: 0.9 }, "#e8803a");
        world.shake = 4;
        world.sfx("boom");
        return true;
      },
    },
    {
      name: "Returning Axe",
      text: ["Throw a spinning axe that comes back to your hand.", "Hits 30% harder.", "Two axes at once."],
      mana: 12,
      cooldown: 5,
      cast(world, rank) {
        world.aim(150, world.pointer, true);
        const h = world.hero;
        const base = Math.atan2(h.faceY, h.faceX);
        const axes = rank === 3 ? 2 : 1;
        for (let i = 0; i < axes; i++) {
          const a = base + (i - (axes - 1) / 2) * 0.5;
          world.shots.push({
            x: h.x, y: h.y - 2, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230,
            r: 8, dmg: world.skillPower * by(rank, [1.5, 2, 2]), foe: false, life: 2.4, kind: "axe", pierce: 99, push: 90, turn: 0.45,
          });
        }
        world.sfx("cleave");
        return true;
      },
    },
    {
      name: "Berserk",
      text: ["For 8s: +50% damage, faster swings, hits heal 2%.", "10s and +70% damage.", "12s and +90% damage."],
      mana: 0,
      cooldown: 42,
      cast(world, rank) {
        const h = world.hero;
        h.rageT = by(rank, [8, 10, 12]);
        h.ragePower = by(rank, [0.5, 0.7, 0.9]);
        world.blast(h.x, h.y, 46, world.skillPower * 2, { push: 220, stun: 0.6 }, "#cf3b40");
        world.shake = 5;
        world.sfx("ult");
        return true;
      },
    },
  ],
  daggers: [
    {
      name: "Shadow Step",
      text: ["Vanish and stab the nearest foe in the back.", "The stab hits 40% harder.", "80% harder, and it stuns."],
      mana: 10,
      cooldown: 3.5,
      cast(world, rank) {
        const h = world.hero;
        const foe = world.nearestFoe(h.x, h.y, 140);
        if (!foe) return false;
        world.puff(h.x, h.y, "#6b6486", 12);
        world.stepBehind(foe);
        h.invuln = Math.max(h.invuln, 0.45);
        world.slash(foe.x, foe.y);
        world.hurtMonster(foe, world.skillPower * by(rank, [2.6, 3.6, 4.7]), { ...away(foe, h.x, h.y, 60), melee: true, stun: rank === 3 ? 1 : 0 });
        world.sfx("stab");
        return true;
      },
    },
    {
      name: "Venom Fan",
      text: ["Throw 5 poisoned knives. Poison bites for 3s.", "7 knives and stronger poison.", "9 knives and the strongest poison."],
      mana: 14,
      cooldown: 6,
      cast(world, rank) {
        world.aim(130, world.pointer, true);
        const h = world.hero;
        const base = Math.atan2(h.faceY, h.faceX);
        const knives = by(rank, [5, 7, 9]);
        for (let i = 0; i < knives; i++) {
          const a = base + (i - (knives - 1) / 2) * 0.17;
          world.shots.push({
            x: h.x + Math.cos(a) * 6, y: h.y - 2 + Math.sin(a) * 6, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240,
            r: 3.5, dmg: world.skillPower * 0.7, foe: false, life: 0.55, kind: "venom", push: 40, poison: world.skillPower * by(rank, [0.55, 0.8, 1.1]),
          });
        }
        world.sfx("stab");
        return true;
      },
    },
    {
      name: "Thousand Cuts",
      text: ["Blink between foes for 10 strikes, untouchable.", "14 stronger strikes.", "18 of the strongest strikes."],
      mana: 0,
      cooldown: 34,
      cast(world, rank) {
        const h = world.hero;
        if (!world.nearestFoe(h.x, h.y, 150)) return false;
        const home = { x: h.x, y: h.y };
        const strikes = by(rank, [10, 14, 18]);
        h.invuln = Math.max(h.invuln, strikes * 0.08 + 0.5);
        world.sfx("ult");
        world.repeat(0.08, strikes, (i) => {
          const foes = world.foesNear(home.x, home.y, 170);
          if (foes.length) {
            const foe = foes[i % foes.length];
            world.puff(h.x, h.y, "#6b6486", 3);
            world.stepBehind(foe);
            world.slash(foe.x, foe.y);
            world.hurtMonster(foe, world.skillPower * by(rank, [1.3, 1.55, 1.8]), away(foe, h.x, h.y, 20));
            world.sfx("stab");
          }
          if (i === strikes - 1) {
            h.x = home.x;
            h.y = home.y;
          }
        });
        return true;
      },
    },
  ],
  bow: [
    {
      name: "Volley",
      text: ["Loose a fan of 5 arrows at once.", "7 arrows.", "9 arrows, each piercing two foes."],
      mana: 12,
      cooldown: 4,
      cast(world, rank) {
        world.aim(170, world.pointer, true);
        const h = world.hero;
        const base = Math.atan2(h.faceY, h.faceX);
        const arrows = by(rank, [5, 7, 9]);
        for (let i = 0; i < arrows; i++) {
          const a = base + (i - (arrows - 1) / 2) * 0.13;
          world.shots.push({
            x: h.x + Math.cos(a) * 8, y: h.y - 2 + Math.sin(a) * 8, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300,
            r: 3.5, dmg: world.skillPower * 0.8, foe: false, life: 0.6, kind: "arrow", pierce: rank === 3 ? 2 : 0, push: 80,
          });
        }
        world.sfx("shoot");
        return true;
      },
    },
    {
      name: "Frost Arrow",
      text: ["Bursts into ice, freezing foes for 1.5s.", "A wider burst that freezes 2s.", "Wider again, freezing 2.6s."],
      mana: 15,
      cooldown: 8,
      cast(world, rank) {
        world.aim(170, world.pointer, true);
        const h = world.hero;
        world.shots.push({
          x: h.x + h.faceX * 8, y: h.y - 2 + h.faceY * 8, vx: h.faceX * 260, vy: h.faceY * 260,
          r: 4, dmg: world.skillPower * by(rank, [1.4, 1.8, 2.3]), foe: false, life: 0.65, kind: "frost", push: 40,
          splash: by(rank, [34, 42, 50]), splashShare: 0.7, freeze: by(rank, [1.5, 2, 2.6]),
        });
        world.sfx("shoot");
        return true;
      },
    },
    {
      name: "Arrow Storm",
      text: ["Darken the ceiling: 26 arrows rain on one spot.", "38 arrows over a wider area.", "52 arrows, wider still."],
      mana: 0,
      cooldown: 34,
      cast(world, rank) {
        const spot = target(world, 170);
        const arrows = by(rank, [26, 38, 52]);
        const radius = by(rank, [36, 40, 44]);
        world.sfx("ult");
        world.repeat(2.4 / arrows, arrows, (i) => {
          const a = Math.random() * Math.PI * 2;
          const d = Math.sqrt(Math.random()) * radius;
          const x = spot.x + Math.cos(a) * d;
          const y = spot.y + Math.sin(a) * d;
          world.fx.push({ kind: "arrowfall", x, y, t: 0, dur: 0.16 });
          world.after(0.16, () => {
            for (const m of world.foesNear(x, y, 14)) world.hurtMonster(m, world.skillPower * 1.35, away(m, x, y, 15));
            world.puff(x, y, "#c8c4bd", 2, 30);
            if (i % 4 === 0) world.sfx("smash");
          });
        });
        return true;
      },
    },
  ],
  staff: [
    {
      name: "Chain Lightning",
      text: ["A bolt that leaps between 4 foes.", "Leaps between 6 and hits 25% harder.", "Leaps between 9 and hits 55% harder."],
      mana: 13,
      cooldown: 4,
      cast(world, rank) {
        const h = world.hero;
        let from = { x: h.x + h.faceX * 8, y: h.y - 2 + h.faceY * 8 };
        const struck = new Set<number>();
        const points = [from];
        for (let i = 0; i < by(rank, [4, 6, 9]); i++) {
          const next = world.nearestFoe(from.x, from.y, i ? 78 : 160, struck);
          if (!next) break;
          struck.add(next.id);
          points.push({ x: next.x, y: next.y - 3 });
          world.hurtMonster(next, world.skillPower * by(rank, [1.7, 2.1, 2.6]), away(next, from.x, from.y, 40));
          from = { x: next.x, y: next.y };
        }
        if (points.length < 2) return false;
        world.turnTo(points[1].x - h.x, points[1].y - h.y);
        world.fx.push({ kind: "lightning", x: h.x, y: h.y, t: 0, dur: 0.28, points });
        world.sfx("zap");
        return true;
      },
    },
    {
      name: "Arcane Ward",
      text: ["A shell soaks up damage for 8s, then bursts.", "A shell 60% thicker.", "A shell more than twice as thick."],
      mana: 16,
      cooldown: 12,
      cast(world, rank) {
        const h = world.hero;
        h.ward = Math.round((18 + h.maxHp * 0.22) * by(rank, [1, 1.6, 2.2]) * (1 + 0.02 * h.stats.int));
        h.wardT = 8;
        world.puff(h.x, h.y, "#a6f5ff", 16);
        world.sfx("guard");
        return true;
      },
    },
    {
      name: "Meteor Fall",
      text: ["Call down 4 meteors that leave the ground burning.", "6 larger meteors.", "9 of the largest meteors."],
      mana: 0,
      cooldown: 38,
      cast(world, rank) {
        const spot = target(world, 160);
        const count = by(rank, [4, 6, 9]);
        const radius = by(rank, [28, 32, 36]);
        world.sfx("ult");
        for (let i = 0; i < count; i++) {
          const a = i * 2.4;
          const d = i === 0 ? 0 : 16 + i * 5;
          let x = spot.x + Math.cos(a) * d;
          let y = spot.y + Math.sin(a) * d;
          if (world.blocked(x, y, 3)) ({ x, y } = spot);
          world.after(i * 0.22, () => world.fx.push({ kind: "meteor", x, y, t: 0, dur: 0.6, r: radius }));
          world.after(i * 0.22 + 0.6, () => {
            world.blast(x, y, radius, world.skillPower * by(rank, [3, 3.5, 4]), { push: 120, stun: 0.4 }, "#e8803a");
            world.zones.push({ x, y, r: radius * 0.6, t: 0, dur: 2, dmg: world.skillPower * 0.35, kind: "wake" });
            world.puff(x, y, "#e8803a", 18, 90);
            world.shake = Math.max(world.shake, 4);
            world.sfx("boom");
          });
        }
        return true;
      },
    },
  ],
};

export const freshStats = (): Stats => ({ str: 0, vit: 0, def: 0, agi: 0, int: 0 });

/** Every status point earned by a level, for old saves and for resetting. */
export const pointsEarned = (level: number) => STARTING_POINTS + (level - 1) * POINTS_PER_LEVEL;
