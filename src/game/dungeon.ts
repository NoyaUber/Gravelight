import { TILE, isBossFloor } from "./config";

export const WALL = 0;
export const FLOOR = 1;

export interface Room {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  /** Steps from the entrance through the room graph. */
  depth: number;
  role: "start" | "normal" | "warden" | "exit" | "boss" | "treasure";
}

export interface Dungeon {
  w: number;
  h: number;
  tiles: Uint8Array;
  /** Which room each tile belongs to, or -1 for corridors and rock. */
  roomAt: Int16Array;
  seen: Uint8Array;
  /** Bumped whenever new ground is revealed, so cached fog can be discarded. */
  seenVersion: number;
  rooms: Room[];
  start: Room;
  exit: Room;
  stairs: { x: number; y: number };
  /** Weapon rack in the entrance room, where loadouts can be changed. */
  rack: { x: number; y: number };
  chests: Array<{ x: number; y: number }>;
  torches: Array<{ x: number; y: number }>;
  urns: Array<{ x: number; y: number }>;
  spikes: Array<{ x: number; y: number; phase: number }>;
}

/** Small deterministic generator so a saved floor can be rebuilt from its seed. */
export function makeRng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateDungeon(floor: number, seed: number): Dungeon {
  // A layout can come out too cramped to be useful, so retry with nearby seeds.
  for (let attempt = 0; attempt < 40; attempt++) {
    const dungeon = tryGenerate(floor, seed + attempt * 7919);
    if (dungeon) return dungeon;
  }
  throw new Error(`Could not lay out floor ${floor}`);
}

function tryGenerate(floor: number, seed: number): Dungeon | null {
  const rng = makeRng(seed);
  const int = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
  const boss = isBossFloor(floor);

  const w = Math.min(66, 41 + Math.floor(floor * 0.9));
  const h = Math.min(52, 33 + Math.floor(floor * 0.7));
  const tiles = new Uint8Array(w * h);
  const roomAt = new Int16Array(w * h).fill(-1);
  const rooms: Room[] = [];
  const target = Math.min(14, 7 + Math.floor(floor / 4)) - (boss ? 2 : 0);

  const place = (rw: number, rh: number, role: Room["role"]) => {
    for (let i = 0; i < 80; i++) {
      const x = int(2, w - rw - 3);
      const y = int(3, h - rh - 3);
      const clash = rooms.some((r) => x < r.x + r.w + 3 && x + rw + 3 > r.x && y < r.y + r.h + 4 && y + rh + 4 > r.y);
      if (clash) continue;
      rooms.push({ x, y, w: rw, h: rh, cx: x + (rw >> 1), cy: y + (rh >> 1), depth: 0, role });
      return true;
    }
    return false;
  };

  if (boss && !place(15, 11, "boss")) return null;
  for (let i = 0; i < target; i++) place(int(6, 11), int(5, 8), "normal");
  if (rooms.length < 5) return null;

  // Connect every room with the shortest set of links, then add loops.
  const links: Array<[number, number]> = [];
  const dist = (a: Room, b: Room) => Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy);
  const joined = new Set([0]);
  while (joined.size < rooms.length) {
    let best: [number, number] | null = null;
    let bestD = Infinity;
    for (const a of joined) {
      for (let b = 0; b < rooms.length; b++) {
        if (joined.has(b)) continue;
        const d = dist(rooms[a], rooms[b]);
        if (d < bestD) {
          bestD = d;
          best = [a, b];
        }
      }
    }
    links.push(best!);
    joined.add(best![1]);
  }
  const loops = Math.max(1, Math.floor(rooms.length / 4));
  for (let i = 0; i < loops; i++) {
    const a = int(0, rooms.length - 1);
    const b = int(0, rooms.length - 1);
    // The boss room keeps a single entrance so it is never crossed by accident.
    if (a === b || rooms[a].role === "boss" || rooms[b].role === "boss") continue;
    if (dist(rooms[a], rooms[b]) < 26) links.push([a, b]);
  }

  const carve = (x: number, y: number) => {
    if (x > 0 && y > 1 && x < w - 1 && y < h - 1) tiles[y * w + x] = FLOOR;
  };
  rooms.forEach((r, i) => {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        carve(x, y);
        roomAt[y * w + x] = i;
      }
    }
    // Nibble corners and add pillars so rooms are not all plain boxes.
    if (r.role === "normal" && rng() < 0.45) {
      for (const [x, y] of [
        [r.x, r.y],
        [r.x + r.w - 1, r.y],
        [r.x, r.y + r.h - 1],
        [r.x + r.w - 1, r.y + r.h - 1],
      ]) {
        tiles[y * w + x] = WALL;
        roomAt[y * w + x] = -1;
      }
    }
  });

  for (const [ai, bi] of links) {
    const a = rooms[ai];
    const b = rooms[bi];
    let x = a.cx;
    let y = a.cy;
    const step = () => {
      carve(x, y);
      carve(x + 1, y);
      carve(x, y + 1);
      carve(x + 1, y + 1);
    };
    const goX = () => {
      while (x !== b.cx) {
        step();
        x += Math.sign(b.cx - x);
      }
    };
    const goY = () => {
      while (y !== b.cy) {
        step();
        y += Math.sign(b.cy - y);
      }
    };
    if (rng() < 0.5) {
      goX();
      goY();
    } else {
      goY();
      goX();
    }
    step();
  }

  // Pillars go in after corridors, and only where they cannot pinch a path.
  rooms.forEach((r) => {
    if (r.role === "boss") {
      for (const [x, y] of [
        [r.x + 3, r.y + 3],
        [r.x + r.w - 4, r.y + 3],
        [r.x + 3, r.y + r.h - 4],
        [r.x + r.w - 4, r.y + r.h - 4],
      ]) tiles[y * w + x] = WALL;
    } else if (r.w >= 9 && r.h >= 7 && rng() < 0.6) {
      tiles[(r.y + 2) * w + r.x + 2] = WALL;
      tiles[(r.y + 2) * w + r.x + r.w - 3] = WALL;
      tiles[(r.y + r.h - 3) * w + r.x + 2] = WALL;
      tiles[(r.y + r.h - 3) * w + r.x + r.w - 3] = WALL;
    }
  });

  // Walk the room graph from the entrance to decide what each room is for.
  const neighbours = rooms.map(() => new Set<number>());
  for (const [a, b] of links) {
    neighbours[a].add(b);
    neighbours[b].add(a);
  }
  const depthFrom = (from: number) => {
    const depth = rooms.map(() => -1);
    depth[from] = 0;
    const queue = [from];
    while (queue.length) {
      const at = queue.shift()!;
      for (const next of neighbours[at]) {
        if (depth[next] >= 0) continue;
        depth[next] = depth[at] + 1;
        queue.push(next);
      }
    }
    return depth;
  };
  const farthest = (depth: number[], skip: Set<number>) => {
    let best = -1;
    depth.forEach((d, i) => {
      if (!skip.has(i) && (best < 0 || d > depth[best])) best = i;
    });
    return best;
  };

  let startIndex: number;
  let exitIndex: number;
  if (boss) {
    exitIndex = 0;
    startIndex = farthest(depthFrom(0), new Set([0]));
  } else {
    startIndex = farthest(depthFrom(int(0, rooms.length - 1)), new Set());
    exitIndex = farthest(depthFrom(startIndex), new Set([startIndex]));
  }
  const depth = depthFrom(startIndex);
  rooms.forEach((r, i) => (r.depth = depth[i]));
  rooms[startIndex].role = "start";
  if (!boss) {
    rooms[exitIndex].role = "exit";
    const warden = farthest(depth, new Set([startIndex, exitIndex]));
    rooms[warden].role = "warden";
  }
  const spare = rooms.filter((r) => r.role === "normal").sort((a, b) => b.depth - a.depth);
  if (spare[0]) spare[0].role = "treasure";

  const start = rooms[startIndex];
  const exit = rooms[exitIndex];
  const isFloor = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] === FLOOR;

  // Everything important must be reachable on foot.
  const reach = new Uint8Array(w * h);
  const queue = [start.cy * w + start.cx];
  if (!isFloor(start.cx, start.cy)) return null;
  reach[queue[0]] = 1;
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head];
    for (const next of [at - 1, at + 1, at - w, at + w]) {
      if (tiles[next] === FLOOR && !reach[next]) {
        reach[next] = 1;
        queue.push(next);
      }
    }
  }
  if (rooms.some((r) => !reach[r.cy * w + r.cx])) return null;

  const stairs = { x: exit.cx, y: boss ? exit.y + 1 : exit.cy };
  const chests = rooms.filter((r) => r.role === "treasure").map((r) => ({ x: r.cx, y: r.cy }));

  const torches: Dungeon["torches"] = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (tiles[y * w + x] !== WALL || !isFloor(x, y + 1)) continue;
      const near = torches.some((t) => Math.abs(t.x - x) + Math.abs(t.y - y) < 6);
      if (!near && rng() < (roomAt[(y + 1) * w + x] >= 0 ? 0.34 : 0.1)) torches.push({ x, y });
    }
  }

  // Against the back wall where possible, clear of doorways and of the spawn point.
  let rack = { x: start.x + 1, y: start.y + 1 };
  for (let x = start.x + 1; x < start.x + start.w - 1; x++) {
    if (isFloor(x, start.y) && ![-1, 0, 1].some((o) => isFloor(x + o, start.y - 1))) {
      rack = { x, y: start.y };
      break;
    }
  }
  const taken = new Set<number>([stairs.y * w + stairs.x, rack.y * w + rack.x, rack.y * w + rack.x + 1, ...chests.map((c) => c.y * w + c.x)]);
  const urns: Dungeon["urns"] = [];
  const spikes: Dungeon["spikes"] = [];
  for (const r of rooms) {
    if (r.role !== "boss") {
      const count = int(0, 3) + (r.role === "treasure" ? 2 : 0);
      for (let i = 0; i < count; i++) {
        // Urns hug the back wall, out of the way of a fight.
        const x = int(r.x, r.x + r.w - 1);
        const y = r.y;
        const key = y * w + x;
        // Never beside a doorway, where one could wedge somebody in the opening.
        const beside = [-2, -1, 0, 1, 2].some((o) => isFloor(x + o, y - 1));
        if (!isFloor(x, y) || beside || taken.has(key)) continue;
        taken.add(key);
        urns.push({ x: x * TILE + 8, y: y * TILE + 9 });
      }
    }
    if (floor >= 4 && (r.role === "normal" || r.role === "treasure") && rng() < 0.55) {
      const phase = rng() * 3;
      const horizontal = rng() < 0.5;
      const length = int(3, 5);
      const sx = horizontal ? r.cx - (length >> 1) : r.x + int(1, r.w - 2);
      const sy = horizontal ? r.y + int(1, r.h - 2) : r.cy - (length >> 1);
      for (let i = 0; i < length; i++) {
        const x = sx + (horizontal ? i : 0);
        const y = sy + (horizontal ? 0 : i);
        const key = y * w + x;
        if (!isFloor(x, y) || taken.has(key)) continue;
        taken.add(key);
        spikes.push({ x, y, phase });
      }
    }
  }

  return {
    w, h, tiles, roomAt, seen: new Uint8Array(w * h), seenVersion: 0, rooms, start, exit, stairs, rack, chests, torches, urns, spikes,
  };
}
