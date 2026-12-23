/**
 * Weapons are drawn lying flat, pointing right, then turned to any of 32
 * angles by sampling, so they stay crisp pixels however they are swung.
 */

import type { WeaponId } from "../game/weapons";
import { INK, Pixels, mix, type Point } from "./pixels";

export type ArtId = Exclude<WeaponId, "bow"> | "arrow" | "knife";

const ART: Record<ArtId, { grip: Point; rows: string[] }> = {
  sword: { grip: [1, 1.5], rows: ["..g.........", "nngwwwwwwww.", "NNGmmmmmmmmw", "..G........."] },
  spear: {
    grip: [7, 1.5],
    rows: ["...............ww.....", "nnnnnnnnnnnnngrmmmmmw.", "NNNNNNNNNNNNNgrMMMMmmw", "...............MM....."],
  },
  axe: {
    grip: [2, 2.5],
    rows: ["..........wwm..", ".........wmmmm.", "nnnnnnnnnGGGGng", "NNNNNNNNNGGGGNG", ".........mmmmM.", "..........MMM.."],
  },
  daggers: { grip: [0, 1.5], rows: [".g.....", "ngwwww.", "Ngmmmmw", ".g....."] },
  staff: {
    grip: [5, 1.5],
    rows: ["............gg..", "nnnnnnnnnnng22g.", "NNNNNNNNNNNg24g.", "............gg.."],
  },
  arrow: { grip: [5, 1], rows: ["rr......m..", "nnnnnnnnmmw", "rr......m.."] },
  knife: { grip: [2, 1], rows: [".g....", "ngwwww", ".gmmm."] },
};

/** Blades take a new colour with each upgrade. */
const TINTS = ["#c8c4bd", "#84dbe2", "#f5cb5c", "#e8803a", "#ff8df1", "#a6f5ff"];
export const weaponTint = (level: number) => TINTS[Math.min(TINTS.length - 1, level)];

function colors(level: number): Record<string, string> {
  const m = weaponTint(level);
  return {
    m,
    M: mix(m, INK, 0.35),
    w: mix(m, "#ffffff", 0.6),
    n: "#8a5638",
    N: "#4c2c33",
    g: "#f5cb5c",
    G: "#b3762c",
    r: "#cf3b40",
    "2": "#a6f5ff",
    "4": "#4384d3",
  };
}

export interface Turned {
  image: HTMLCanvasElement;
  /** Draw at (x - r, y - r) to put the grip on (x, y). */
  r: number;
}

const TURNS = 32;
const turnOf = (angle: number) => ((Math.round((angle / (Math.PI * 2)) * TURNS) % TURNS) + TURNS) % TURNS;
const turned = new Map<string, Turned>();

export function weaponSprite(id: ArtId, level: number, angle: number): Turned {
  const turn = turnOf(angle);
  const key = `${id}:${level}:${turn}`;
  let out = turned.get(key);
  if (out) return out;
  const { grip, rows } = ART[id];
  const palette = colors(level);
  const reach = Math.ceil(Math.hypot(Math.max(grip[0], rows[0].length - grip[0]), Math.max(grip[1], rows.length - grip[1]))) + 2;
  const px = new Pixels(reach * 2 + 1, reach * 2 + 1);
  const cos = Math.cos((turn / TURNS) * Math.PI * 2);
  const sin = Math.sin((turn / TURNS) * Math.PI * 2);
  for (let y = 0; y < px.h; y++) {
    for (let x = 0; x < px.w; x++) {
      const dx = x - reach;
      const dy = y - reach;
      const sx = Math.round(grip[0] + dx * cos + dy * sin);
      const sy = Math.round(grip[1] - dx * sin + dy * cos);
      const color = palette[rows[sy]?.[sx] ?? "."];
      if (color) px.set(x, y, color);
    }
  }
  out = { image: px.outline().canvas(), r: reach };
  turned.set(key, out);
  return out;
}

/** The bow is plotted from curves so its string can actually be drawn back. */
export function bowSprite(level: number, angle: number, draw: number, nocked: boolean): Turned {
  const turn = turnOf(angle);
  const pull = Math.round(draw * 4);
  const key = `bow:${level}:${turn}:${pull}:${nocked}`;
  let out = turned.get(key);
  if (out) return out;
  const r = 14;
  const px = new Pixels(r * 2 + 1, r * 2 + 1);
  const cos = Math.cos((turn / TURNS) * Math.PI * 2);
  const sin = Math.sin((turn / TURNS) * Math.PI * 2);
  // u runs along the aim, v across it.
  const line = (u0: number, v0: number, u1: number, v1: number, color: string) =>
    px.line(r + u0 * cos - v0 * sin, r + u0 * sin + v0 * cos, r + u1 * cos - v1 * sin, r + u1 * sin + v1 * cos, color);
  const limb = (v: number) => 2 - (v / 6) ** 2 * 4;
  for (let v = -6; v < 6; v++) {
    line(limb(v), v, limb(v + 1), v + 1, "#bf8550");
    line(limb(v) - 1, v, limb(v + 1) - 1, v + 1, "#8a5638");
  }
  const nock = -2 - pull;
  line(-2, -6, nock, 0, "#dbd4c6");
  line(nock, 0, -2, 6, "#dbd4c6");
  line(1, -1, 1, 1, "#f5cb5c");
  if (nocked) {
    line(nock, 0, nock + 9, 0, "#c28a52");
    line(nock + 8, -1, nock + 8, 1, weaponTint(level));
    line(nock + 9, 0, nock + 11, 0, mix(weaponTint(level), "#ffffff", 0.5));
    line(nock, -1, nock + 1, -1, "#cf3b40");
    line(nock, 1, nock + 1, 1, "#cf3b40");
  }
  out = { image: px.outline().canvas(), r };
  turned.set(key, out);
  return out;
}

/** Trims the empty border off a sprite so icons sit flush. */
function crop(src: HTMLCanvasElement) {
  const { data } = src.getContext("2d")!.getImageData(0, 0, src.width, src.height);
  let x0 = src.width;
  let y0 = src.height;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      if (!data[(y * src.width + x) * 4 + 3]) continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext("2d")!.drawImage(src, -x0, -y0);
  return out;
}

export function weaponIcon(id: WeaponId) {
  const slant = -Math.PI / 4;
  if (id === "bow") return crop(bowSprite(0, slant, 0.5, true).image);
  if (id === "daggers") {
    const a = weaponSprite("daggers", 0, slant);
    const b = weaponSprite("daggers", 0, slant * 3);
    const out = document.createElement("canvas");
    out.width = a.image.width + 7;
    out.height = a.image.height;
    const ctx = out.getContext("2d")!;
    ctx.drawImage(b.image, 7, 0);
    ctx.drawImage(a.image, 0, 0);
    return crop(out);
  }
  return crop(weaponSprite(id, 0, slant).image);
}
