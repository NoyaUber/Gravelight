import { MONSTERS, TILE } from "./config";
import type { Monster, Shot, World } from "./world";

/** Heads for the hero: straight when there is a clear line, otherwise around walls. */
function approach(world: World, m: Monster, speed: number, dt: number) {
  const { hero, dungeon, flow } = world;
  let dx = hero.x - m.x;
  let dy = hero.y - m.y;
  const ghost = MONSTERS[m.kind].ghost;
  if (!ghost && !world.canSee(m.x, m.y, hero.x, hero.y)) {
    const tx = Math.floor(m.x / TILE);
    const ty = Math.floor(m.y / TILE);
    let best = flow[ty * dungeon.w + tx];
    if (best < 0) best = 9999;
    let gx = 0;
    let gy = 0;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const d = flow[(ty + oy) * dungeon.w + tx + ox] ?? -1;
      if (d < 0 || d >= best) continue;
      if (ox && oy && (!world.isFloor(tx + ox, ty) || !world.isFloor(tx, ty + oy))) continue;
      best = d;
      gx = ox;
      gy = oy;
    }
    if (!gx && !gy) return;
    dx = (tx + gx) * TILE + 8 - m.x;
    dy = (ty + gy) * TILE + 8 - m.y;
  }
  const d = Math.hypot(dx, dy) || 1;
  m.dx = dx / d;
  m.dy = dy / d;
  travel(world, m, m.dx, m.dy, speed, dt);
}

function travel(world: World, m: Monster, dx: number, dy: number, pace: number, dt: number): boolean {
  const speed = m.slow > 0 ? pace * 0.5 : pace;
  m.anim += dt * (3 + speed * 0.12);
  if (MONSTERS[m.kind].ghost) {
    m.x += dx * speed * dt;
    m.y += dy * speed * dt;
    return false;
  }
  return world.slide(m, dx * speed * dt, dy * speed * dt, Math.min(m.r, 7));
}

function touch(world: World, m: Monster, scale = 1) {
  const { hero } = world;
  if (Math.hypot(hero.x - m.x, hero.y - m.y) < m.r * 0.8 + 4) {
    world.hurtHero(m.dmg * scale, m.x, m.y);
    return true;
  }
  return false;
}

function face(world: World, m: Monster) {
  const dx = world.hero.x - m.x;
  const dy = world.hero.y - m.y;
  const d = Math.hypot(dx, dy) || 1;
  m.dx = dx / d;
  m.dy = dy / d;
  return d;
}

function fire(world: World, m: Monster, angle: number, speed: number, kind: Shot["kind"], scale = 0.8) {
  world.shots.push({
    x: m.x + Math.cos(angle) * m.r, y: m.y + Math.sin(angle) * m.r,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    r: 3.5, dmg: m.dmg * scale, foe: true, life: 3.2, kind,
  });
}

function fan(world: World, m: Monster, count: number, spread: number, speed: number, kind: Shot["kind"]) {
  const base = Math.atan2(m.dy, m.dx);
  for (let i = 0; i < count; i++) fire(world, m, base + (count > 1 ? i / (count - 1) - 0.5 : 0) * spread, speed, kind);
  world.sfx("foeBolt");
}

function ring(world: World, m: Monster, count: number, speed: number, kind: Shot["kind"], offset = 0) {
  for (let i = 0; i < count; i++) fire(world, m, offset + (i / count) * Math.PI * 2, speed, kind, 0.7);
  world.sfx("foeBolt");
}

function enter(m: Monster, state: Monster["state"]) {
  m.state = state;
  m.t = 0;
}

export function updateMonster(world: World, m: Monster, dt: number) {
  // Leaps and boss attacks are tied to drawn warnings, so those keep real time.
  const pace = m.boss || m.kind === "slime" ? 1 : world.tempo;
  m.t += dt * pace;
  m.cd -= dt * pace;
  if (world.hero.dead) {
    m.anim += dt * 2;
    return;
  }
  // Staggered by a heavy blow: nothing happens until it recovers.
  if (m.stun > 0) {
    m.stun -= dt;
    return;
  }
  BRAINS[m.kind](world, m, dt);
}

type Brain = (world: World, m: Monster, dt: number) => void;

const BRAINS: Record<Monster["kind"], Brain> = {
  slime(world, m, dt) {
    // Rest, then hop. The pause is the player's opening.
    if (m.state === "chase") {
      m.anim += dt * 3;
      if (m.t > 0.42) {
        face(world, m);
        enter(m, "strike");
      }
    } else {
      const k = m.t / 0.42;
      m.z = Math.sin(Math.min(1, k) * Math.PI) * 6;
      approach(world, m, m.speed * 2.5, dt);
      if (k >= 1) {
        m.z = 0;
        enter(m, "chase");
        m.t = -Math.random() * 0.2;
      }
    }
    touch(world, m);
  },

  bat(world, m, dt) {
    m.z = 6 + Math.sin(m.anim * 0.8) * 2;
    if (m.state === "recover") {
      travel(world, m, -m.dx, -m.dy, m.speed * 1.1, dt);
      if (m.t > 0.55) enter(m, "chase");
      return;
    }
    approach(world, m, m.speed, dt);
    // Weave from side to side so it is a moving target.
    const sway = Math.sin(world.time * 5 + m.id) * m.speed * 0.8;
    world.slide(m, -m.dy * sway * dt, m.dx * sway * dt, 5);
    if (touch(world, m)) enter(m, "recover");
  },

  skeleton(world, m, dt) {
    const d = Math.hypot(world.hero.x - m.x, world.hero.y - m.y);
    if (m.state === "chase") {
      approach(world, m, m.speed, dt);
      if (d < 23 && world.canSee(m.x, m.y, world.hero.x, world.hero.y)) {
        face(world, m);
        enter(m, "windup");
      }
    } else if (m.state === "windup") {
      if (m.t > 0.42) enter(m, "strike");
    } else if (m.state === "strike") {
      travel(world, m, m.dx, m.dy, 120, dt);
      touch(world, m);
      if (m.t > 0.17) enter(m, "recover");
    } else if (m.t > 0.55) enter(m, "chase");
  },

  cultist(world, m, dt) {
    const d = Math.hypot(world.hero.x - m.x, world.hero.y - m.y);
    const sees = world.canSee(m.x, m.y, world.hero.x, world.hero.y);
    if (m.state === "windup") {
      face(world, m);
      if (m.t > 0.55) {
        fan(world, m, world.floor >= 12 ? 3 : 1, 0.5, 82 + world.floor, "orb");
        m.cd = 1.7 + Math.random();
        enter(m, "chase");
      }
      return;
    }
    if (sees && m.cd <= 0 && d < 140) {
      enter(m, "windup");
      return;
    }
    if (!sees || d > 95) approach(world, m, m.speed, dt);
    else if (d < 58) {
      face(world, m);
      travel(world, m, -m.dx, -m.dy, m.speed * 0.9, dt);
    } else {
      face(world, m);
      travel(world, m, -m.dy, m.dx, m.speed * 0.5 * (m.id % 2 ? 1 : -1), dt);
    }
  },

  gnasher(world, m, dt) {
    charger(world, m, dt, 200, 0.6);
    if (m.state === "chase") touch(world, m, 0.6);
  },

  wraith(world, m, dt) {
    m.z = 3 + Math.sin(m.anim) * 2;
    if (m.state === "strike") {
      travel(world, m, m.dx, m.dy, 125, dt);
      if (touch(world, m) || m.t > 0.55) {
        m.cd = 2.2;
        enter(m, "recover");
      }
      return;
    }
    if (m.state === "windup") {
      face(world, m);
      if (m.t > 0.5) enter(m, "strike");
      return;
    }
    if (m.state === "recover") {
      m.anim += dt * 3;
      if (m.t > 0.7) enter(m, "chase");
      return;
    }
    approach(world, m, m.speed, dt);
    touch(world, m);
    if (m.cd <= 0 && Math.hypot(world.hero.x - m.x, world.hero.y - m.y) < 72) enter(m, "windup");
  },

  golem(world, m, dt) {
    if (m.state === "chase") {
      approach(world, m, m.speed, dt);
      if (Math.hypot(world.hero.x - m.x, world.hero.y - m.y) < 32) {
        face(world, m);
        enter(m, "windup");
        world.zones.push({ x: m.x + m.dx * 12, y: m.y + m.dy * 12 + 4, r: 30, t: 0, dur: 0.85 / world.tempo, dmg: m.dmg, kind: "warn" });
      }
    } else if (m.state === "windup") {
      if (m.t > 0.85) enter(m, "recover");
    } else if (m.t > 0.9) enter(m, "chase");
  },

  spider(world, m, dt) {
    const d = Math.hypot(world.hero.x - m.x, world.hero.y - m.y);
    if (m.state === "chase") {
      approach(world, m, m.speed, dt);
      // Scuttles sideways as it closes in, so it is hard to line up.
      const sway = Math.sin(world.time * 3.5 + m.id * 2) * m.speed * 0.9;
      travel(world, m, -m.dy, m.dx, sway, dt);
      touch(world, m, 0.7);
      if (m.cd <= 0 && d < 74 && world.canSee(m.x, m.y, world.hero.x, world.hero.y)) enter(m, "windup");
    } else if (m.state === "windup") {
      if (m.t < 0.3) face(world, m);
      if (m.t > 0.42) enter(m, "strike");
    } else if (m.state === "strike") {
      m.z = Math.sin(Math.min(1, m.t / 0.38) * Math.PI) * 9;
      travel(world, m, m.dx, m.dy, 190, dt);
      touch(world, m);
      if (m.t > 0.38) {
        m.z = 0;
        m.cd = 1.3 + Math.random();
        enter(m, "recover");
      }
    } else if (m.t > 0.5) enter(m, "chase");
  },

  /* The Gilded Tomb: marching pillars of sand, fans of embers, rings with gaps. */
  pharaoh(world, m, dt) {
    summonAt(world, m, [0.7, 0.35], "skeleton", 2);
    m.phase = m.hp < m.maxHp / 2 ? 1 : 0;
    if (m.state === "chase") {
      const d = face(world, m);
      if (d > 74) approach(world, m, m.speed, dt);
      else travel(world, m, -m.dy, m.dx, m.speed * 0.8, dt);
      touch(world, m);
      if (m.cd <= 0) {
        m.move = m.moveCount++ % 3;
        m.volley = 0;
        enter(m, "windup");
        if (m.move === 0) {
          // Each row of eruptions lands a beat after the last.
          for (let row = 0; row < 1 + m.phase * 2; row++) {
            const a = Math.atan2(m.dy, m.dx) + (row === 0 ? 0 : row === 1 ? 0.55 : -0.55);
            for (let i = 1; i <= 7; i++) {
              const x = m.x + Math.cos(a) * i * 21;
              const y = m.y + Math.sin(a) * i * 21;
              if (!world.blocked(x, y, 3)) world.zones.push({ x, y, r: 13, t: -i * 0.09, dur: 0.65, dmg: m.dmg, kind: "warn" });
            }
          }
          world.sfx("roar");
        }
      }
      return;
    }
    if (m.state === "windup") {
      if (m.t > 0.55) enter(m, m.move === 0 ? "recover" : "strike");
      return;
    }
    if (m.state === "strike") {
      const gap = m.move === 1 ? 0.36 : 0.6;
      const volleys = (m.move === 1 ? 3 : 2) + m.phase;
      if (m.volley < volleys && m.t >= m.volley * gap) {
        m.volley++;
        face(world, m);
        if (m.move === 1) fan(world, m, m.volley % 2 ? 5 : 6, 1.2, 98, "ember");
        else ring(world, m, 13 + m.phase * 3, 70, "orb", m.volley * 0.24);
      }
      if (m.volley >= volleys && m.t >= volleys * gap) enter(m, "recover");
      return;
    }
    if (m.t > (m.move === 0 ? 0.9 : 0.4)) {
      m.cd = 1.1 - m.phase * 0.4;
      enter(m, "chase");
    }
  },

  /* The Rimevault: scuttles, pounces, spits ice and drops it from the ceiling. */
  widow(world, m, dt) {
    summonAt(world, m, [0.75, 0.5, 0.25], "spider", 2);
    m.phase = m.hp < m.maxHp / 2 ? 1 : 0;
    if (m.state === "chase") {
      face(world, m);
      approach(world, m, m.speed * 0.6, dt);
      travel(world, m, -m.dy, m.dx, Math.sin(world.time * 1.8) * m.speed * 1.5, dt);
      touch(world, m, 0.7);
      if (m.cd <= 0) {
        m.move = m.moveCount++ % 3;
        m.volley = 0;
        const d = Math.min(face(world, m), 104);
        enter(m, "windup");
        if (m.move === 0) {
          m.dx *= d;
          m.dy *= d;
          if (world.blocked(m.x + m.dx, m.y + m.dy, 7)) {
            m.dx = world.hero.x - m.x;
            m.dy = world.hero.y - m.y;
          }
          world.zones.push({ x: m.x + m.dx, y: m.y + m.dy + 5, r: 25, t: 0, dur: 1, dmg: m.dmg, kind: "warn" });
        } else if (m.move === 2) {
          for (let i = 0; i < 6 + m.phase * 3; i++) {
            const a = Math.random() * Math.PI * 2;
            const off = i === 0 ? 0 : 18 + Math.random() * 56;
            const x = world.hero.x + Math.cos(a) * off;
            const y = world.hero.y + Math.sin(a) * off;
            if (!world.blocked(x, y, 4)) world.zones.push({ x, y, r: 13, t: -i * 0.1, dur: 0.8, dmg: m.dmg * 0.8, kind: "warn" });
          }
          world.sfx("foeBolt");
        }
      }
      return;
    }
    if (m.state === "windup") {
      if (m.t > (m.move === 0 ? 0.4 : 0.5)) enter(m, "strike");
      return;
    }
    if (m.state === "strike") {
      if (m.move === 0) {
        const k = Math.min(1, m.t / 0.6);
        m.z = Math.sin(k * Math.PI) * 30;
        world.slide(m, (m.dx / 0.6) * dt, (m.dy / 0.6) * dt, 7);
        if (k >= 1) {
          m.z = 0;
          ring(world, m, 9 + m.phase * 4, 76, "ice", Math.random());
          enter(m, "recover");
        }
        return;
      }
      const volleys = m.move === 1 ? 3 + m.phase : 0;
      if (m.volley < volleys && m.t >= m.volley * 0.3) {
        m.volley++;
        face(world, m);
        fan(world, m, 5, 0.9, 112, "ice");
      }
      if (m.volley >= volleys && m.t >= volleys * 0.3) enter(m, "recover");
      return;
    }
    if (m.t > (m.phase ? 0.5 : 0.8)) {
      m.cd = 1 - m.phase * 0.4;
      enter(m, "chase");
    }
  },

  /* The Mossgrave: great leaps that splash on landing; sheds slimes as it shrinks. */
  gullet(world, m, dt) {
    summonAt(world, m, [0.66, 0.33], "slime", 3);
    m.phase = m.summons;
    if (m.state === "chase") {
      m.anim += dt * 3;
      if (m.t > (m.phase >= 2 ? 0.6 : 0.95)) {
        const { hero } = world;
        // Every third move it spits instead of jumping.
        if (++m.moveCount % 3 === 0) {
          face(world, m);
          fan(world, m, 5 + m.phase, 1.1, 88, "glob");
          m.t = -0.3;
          return;
        }
        const d = Math.min(face(world, m), 92);
        m.dx *= d;
        m.dy *= d;
        enter(m, "strike");
        const land = { x: m.x + m.dx, y: m.y + m.dy };
        if (world.blocked(land.x, land.y, 7)) {
          land.x = hero.x;
          land.y = hero.y;
          m.dx = hero.x - m.x;
          m.dy = hero.y - m.y;
        }
        world.zones.push({ x: land.x, y: land.y + 4, r: 22, t: 0, dur: 0.75, dmg: m.dmg, kind: "warn" });
      }
      touch(world, m, 0.7);
      return;
    }
    if (m.state === "strike") {
      const k = Math.min(1, m.t / 0.75);
      m.z = Math.sin(k * Math.PI) * 34;
      world.slide(m, (m.dx / 0.75) * dt, (m.dy / 0.75) * dt, 7);
      if (k >= 1) {
        m.z = 0;
        ring(world, m, 6 + m.phase * 2, 70, "glob", Math.random());
        enter(m, "chase");
      }
    }
  },

  /* The Drowned Cloister: keeps its distance, throws fans of bone, raises the dead. */
  abbot(world, m, dt) {
    summonAt(world, m, [0.7, 0.35], "skeleton", 2);
    m.z = 2 + Math.sin(world.time * 2) * 2;
    if (m.state === "chase") {
      const d = face(world, m);
      if (d > 86) travel(world, m, m.dx, m.dy, m.speed, dt);
      else if (d < 50) travel(world, m, -m.dx, -m.dy, m.speed * 1.2, dt);
      else travel(world, m, -m.dy, m.dx, m.speed * 0.8, dt);
      if (m.cd <= 0) {
        m.move = m.moveCount++ % 3;
        m.phase = m.hp < m.maxHp / 2 ? 1 : 0;
        enter(m, "windup");
      }
      touch(world, m);
      return;
    }
    if (m.state === "windup") {
      if (m.t > 0.5) {
        m.volley = 0;
        enter(m, "strike");
      }
      return;
    }
    const gap = m.move === 1 ? 0.62 : 0.34;
    const volleys = 3 + m.phase;
    if (m.volley < volleys && m.t >= m.volley * gap) {
      m.volley++;
      const aim = Math.atan2(world.hero.y - m.y, world.hero.x - m.x);
      if (m.move === 1) ring(world, m, 11 + m.phase * 3, 66, "bone", m.volley * 0.29);
      else {
        const count = m.move === 0 ? 5 : 3;
        for (let i = 0; i < count; i++) fire(world, m, aim + (i - (count - 1) / 2) * 0.27, m.move === 0 ? 92 : 128, "bone");
        world.sfx("foeBolt");
      }
    }
    if (m.volley >= volleys && m.t >= volleys * gap) {
      m.cd = 1.25 - m.phase * 0.35;
      enter(m, "chase");
    }
  },

  /* The Cinderworks: charges across the arena, slams, and leaves the ground burning. */
  slagheart(world, m, dt) {
    m.phase = m.hp < m.maxHp / 2 ? 1 : 0;
    if (m.state === "chase") {
      const d = face(world, m);
      approach(world, m, m.speed, dt);
      touch(world, m, 0.7);
      if (m.cd <= 0) {
        m.move = d < 44 ? 1 : m.moveCount++ % 2 === 0 ? 0 : 2;
        enter(m, "windup");
        if (m.move === 1) world.zones.push({ x: m.x, y: m.y + 6, r: 42, t: 0, dur: 0.8, dmg: m.dmg, kind: "warn" });
        if (m.move === 2) {
          // Lob slag at the hero's feet and around them.
          for (let i = 0; i < 4 + m.phase * 2; i++) {
            const a = Math.random() * Math.PI * 2;
            const off = i === 0 ? 0 : 22 + Math.random() * 38;
            const x = world.hero.x + Math.cos(a) * off;
            const y = world.hero.y + Math.sin(a) * off;
            if (!world.blocked(x, y, 4)) world.zones.push({ x, y, r: 15, t: -i * 0.09, dur: 0.85, dmg: m.dmg * 0.8, kind: "warn" });
          }
        }
        world.sfx(m.move === 0 ? "roar" : "foeBolt");
      }
      return;
    }
    if (m.state === "windup") {
      if (m.move === 0) face(world, m);
      if (m.t > (m.move === 0 ? 0.6 : 0.8)) {
        if (m.move === 1) ring(world, m, 10 + m.phase * 4, 78, "ember", Math.random());
        enter(m, m.move === 0 ? "strike" : "recover");
      }
      return;
    }
    if (m.state === "strike") {
      const hit = travel(world, m, m.dx, m.dy, 185, dt);
      touch(world, m);
      if (Math.random() < dt * 16) world.zones.push({ x: m.x, y: m.y + 8, r: 9, t: 0, dur: 2.6, dmg: m.dmg * 0.5, kind: "fire" });
      if (hit || m.t > 0.85) {
        if (hit) {
          world.shake = 5;
          world.sfx("boom");
          ring(world, m, 8, 74, "ember");
        }
        enter(m, "recover");
      }
      return;
    }
    if (m.t > (m.phase ? 0.7 : 1.05)) {
      m.cd = 0.7 - m.phase * 0.3;
      enter(m, "chase");
    }
  },

  /* The Pale Court: blinks around the hall, spins spirals, and calls wraiths. */
  hollowking(world, m, dt) {
    summonAt(world, m, [0.75, 0.45, 0.2], "wraith", 2);
    m.z = 3 + Math.sin(world.time * 2.4) * 2;
    const angry = m.hp < m.maxHp / 2;
    if (m.state === "chase") {
      approach(world, m, m.speed, dt);
      touch(world, m);
      if (m.cd <= 0) {
        m.move = m.moveCount++ % 3;
        enter(m, "windup");
        if (m.move !== 2) blink(world, m);
      }
      return;
    }
    if (m.state === "windup") {
      face(world, m);
      if (m.t > (m.move === 2 ? 0.65 : 0.5)) {
        enter(m, "strike");
        m.fireCd = 0;
        if (m.move === 2) world.sfx("roar");
      }
      return;
    }
    if (m.state === "strike") {
      if (m.move === 2) {
        travel(world, m, m.dx, m.dy, 210, dt);
        touch(world, m);
        if (m.t > 0.45) enter(m, "recover");
        return;
      }
      const every = m.move === 0 ? 0.11 : 0.4;
      const before = Math.floor((m.t - dt) / every);
      const now = Math.floor(m.t / every);
      if (now !== before) {
        if (m.move === 0) {
          const arms = angry ? 3 : 2;
          for (let i = 0; i < arms; i++) fire(world, m, m.t * 2.7 + (i / arms) * Math.PI * 2, 76, "orb", 0.7);
          if (now % 3 === 0) world.sfx("foeBolt");
        } else {
          face(world, m);
          fan(world, m, angry ? 7 : 5, 1.3, 105, "orb");
        }
      }
      if (m.t > (m.move === 0 ? 2.1 : 1.3)) enter(m, "recover");
      return;
    }
    if (m.t > (angry ? 0.45 : 0.8)) {
      m.cd = angry ? 0.5 : 0.9;
      enter(m, "chase");
    }
  },
};

/** Shared by everything that lowers its head and runs. */
function charger(world: World, m: Monster, dt: number, speed: number, windup: number) {
  if (m.state === "chase") {
    approach(world, m, m.speed, dt);
    const d = Math.hypot(world.hero.x - m.x, world.hero.y - m.y);
    if (m.cd <= 0 && d < 104 && world.canSee(m.x, m.y, world.hero.x, world.hero.y)) enter(m, "windup");
  } else if (m.state === "windup") {
    // It commits to a direction just before running, so a late sidestep works.
    if (m.t < windup - 0.15) face(world, m);
    if (m.t > windup) enter(m, "strike");
  } else if (m.state === "strike") {
    const hit = travel(world, m, m.dx, m.dy, speed, dt);
    touch(world, m);
    if (hit || m.t > 0.6) {
      if (hit) {
        world.shake = Math.max(world.shake, 2);
        world.puff(m.x, m.y, "#c8c4bd", 8);
      }
      m.move = hit ? 1 : 0;
      enter(m, "recover");
    }
  } else if (m.t > (m.move ? 1.1 : 0.55)) {
    m.cd = 1.4 + Math.random();
    enter(m, "chase");
  }
}

/** Calls helpers once at each health threshold. */
function summonAt(world: World, m: Monster, thresholds: number[], kind: Monster["kind"], count: number) {
  const due = thresholds.filter((t) => m.hp / m.maxHp <= t).length;
  if (due <= m.summons) return;
  m.summons = due;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random();
    const x = m.x + Math.cos(a) * 26;
    const y = m.y + Math.sin(a) * 26;
    if (!world.blocked(x, y, 6)) world.spawn(kind, x, y, true);
  }
  world.sfx("roar");
}

function blink(world: World, m: Monster) {
  const room = world.dungeon.rooms.find((r) => r.role === "boss");
  if (!room) return;
  world.puff(m.x, m.y, "#ff8df1", 18, 80);
  for (let i = 0; i < 24; i++) {
    const x = (room.x + 1 + Math.random() * (room.w - 2)) * TILE;
    const y = (room.y + 1 + Math.random() * (room.h - 2)) * TILE;
    const d = Math.hypot(world.hero.x - x, world.hero.y - y);
    if (d > 55 && d < 130 && !world.blocked(x, y, 9)) {
      m.x = x;
      m.y = y;
      break;
    }
  }
  world.puff(m.x, m.y, "#ff8df1", 18, 80);
}
