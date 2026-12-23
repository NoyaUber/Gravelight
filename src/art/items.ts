/** Small pickups, furniture and menu icons. */

import { ABILITIES, ELEMENTS } from "../game/abilities";
import { isWeaponId } from "../game/weapons";
import { INK, Pixels, mix } from "./pixels";
import { weaponIcon } from "./weapons";

const PALETTE: Record<string, string> = {
  k: INK,
  w: "#f4ecd8",
  s: "#c8c4bd",
  g: "#8c8a96",
  d: "#56546b",
  r: "#cf3b40",
  R: "#7d2036",
  o: "#e8803a",
  y: "#f5cb5c",
  Y: "#b3762c",
  n: "#8a5638",
  N: "#4c2c33",
  b: "#4384d3",
  B: "#29477f",
  c: "#84dbe2",
  "1": "#ff5b49",
  "2": "#a6f5ff",
  "3": "#ffe37d",
};

const MAPS: Record<string, string[]> = {
  potion: ["..kkkk..", "..knnk..", "..kssk..", ".kswwsk.", "ksrrrrsk", "kr1rrrRk", "krrrrRRk", "kRrrRRRk", ".kkkkkk."],
  key: ["..kkkkk..", ".kyyyyYk.", ".kykkkYk.", ".kyk.kYk.", ".kykkkYk.", ".kyyyYYk.", "..kkyYk..", "...kyYkk.", "...kyyYk.", "...kyYkk.", "...kyyYk.", "...kkkkk."],
  coin: [".kkkk.", "ky3yYk", "k3yyYk", "kyyyYk", "kyYYYk", ".kkkk."],
  gem: ["..k..", ".k2k.", "k2cbk", ".kbk.", "..k.."],
  heart: [".kk.kk.", "k1rkrRk", "k1rrrRk", "krrrRRk", ".krRRk.", "..kRk..", "...k..."],
  urn: ["..kkkkkk..", ".kooooonk.", "..knnnnk..", ".kooonnnk.", "koooonnnNk", "kwowonnNNk", "konwnwNNNk", "koonnnnNNk", ".konnnNNk.", "..knnNNk..", "...kkkk..."],
  chest: [
    "...kkkkkkkkkk...", ".kknnnnnnnnnnkk.", ".knonnnnnnnnnNk.", "kyoonnnnnnnnnNYk", "kyonnnnnnnnnNNYk", "kyyyyyykkyyyyYYk",
    "kkkkkkky3kkkkkkk", "kynnnnky3knnnNYk", "kynnnnnkknnnnNYk", "kynnnnnnnnnnNNYk", "kyNNNNNNNNNNNNYk", "kkkkkkkkkkkkkkkk",
  ],
  chestOpen: [
    "..kkkkkkkkkkkk..", ".kNNNNNNNNNNNNk.", "kYNkkkkkkkkkkNYk", "kYkkkkkkkkkkkkYk", "kyyyyyyyyyyyyyYk", "kkkkkkkkkkkkkkkk",
    "kykkkkkkkkkkkkYk", "kynnnnykkynnnNYk", "kynnnnnyynnnnNYk", "kynnnnnnnnnnNNYk", "kyNNNNNNNNNNNNYk", "kkkkkkkkkkkkkkkk",
  ],
  tree: ["...kkkk...", "...kyyk...", "...kyyk...", "...kkykk..", "..kyyyyyk.", ".kkykkkykk", ".kyyk.kyyk", ".kyyk.kyyk", ".kkkk.kkkk"],
  status: ["....kk....", "...kyyk...", "...kyyk...", "kkkyyyYkkk", "kyyyyyyyYk", ".kyyyyyYk.", "..kyyyYk..", ".kyyYYyYk.", ".kyYkkYYk.", "..kk..kk.."],
  bolt: ["....1...", "...1o...", ".1.oo1..", ".oo33o1.", "1o3ww3o.", "oo3ww3o1", ".oo33oo.", "..oooo.."],
  dash: ["....kkk...", "..k.kck...", "....kcck..", "kk..kccck.", "ccckkccccc", "kk..kcccck", "....kccck.", "..k.kcck..", "....kck...", "....kkk..."],
  shield: ["kkkkkkkkkk", "kwssyyssgk", "kwssyyssgk", "kwyyyyyygk", "kssyyyysgk", "kssyyyygdk", ".kssyygdk.", ".kkssggkk.", "..kksgkk..", "....kk...."],
  boot: ["..kkkkk...", "..knnnk...", "..knnNk...", "..koook...", "..knnNk...", "..knnNkkk.", "..knnnnnnk", "..knnnnnNk", "..kNNNNNNk", "..kkkkkkkk"],
  eye: ["...kkkkkk...", ".kkwwwwwskk.", "kwwwk11kwwsk", "kwwk1kk1kwsk", "kwwk1kk1kwsk", "kswwk11kwssk", ".kksswwsskk.", "...kkkkkk..."],
  fang: ["kkkkkkkkkk", "krrrrrrrRk", "kwwkrrkwsk", "kwwkrrkwsk", ".kwkkkkwk.", ".kwk..kwk.", ".kwk..kwk.", "..k.11.k..", "...1rR1...", "....11...."],
  orb: ["...kkkk...", ".kk2222kk.", ".k2wwccck.", "k2wwccccbk", "k2wcccbbbk", "k2cccbbbbk", "k2ccbbbBBk", ".kcbbbBBk.", ".kkbBBBkk.", "...kkkk..."],
};

const PALE = "#f4ecd8";
const GOLD = "#f5cb5c";
const ICE = "#a6f5ff";
const SKY = "#4384d3";
const RED = "#cf3b40";
const FIRE = "#e8803a";
const GREEN = "#7fc95a";

/** One small picture per skill, on a tile; ultimates get a gold frame. */
const SKILL_ART: Record<string, (px: Pixels, tile: string) => void> = {
  "sword-0": (px, tile) => {
    px.disc(7, 8, 6, 6, PALE);
    px.disc(4.5, 8, 5.5, 5.5, tile);
    px.line(12, 4, 13, 7, ICE);
  },
  "sword-1": (px) => {
    px.poly([[3, 3], [13, 3], [13, 9], [8, 14], [3, 9]], (x) => (x < 8 ? GOLD : "#b3762c"));
    px.rect(7, 4, 2, 8, PALE);
    px.rect(5, 6, 6, 2, PALE);
  },
  "sword-2": (px, tile) => {
    px.disc(8, 8, 6, 6, ICE);
    px.disc(8, 8, 4.6, 4.6, tile);
    px.line(3, 13, 12, 3, PALE, 2);
    px.line(3, 3, 12, 13, GOLD, 2);
  },
  "spear-0": (px) => {
    px.line(2, 13, 10, 5, "#bf8550");
    px.poly([[14, 2], [13, 7], [8, 3]], PALE);
    px.line(2, 7, 5, 4, ICE);
    px.line(7, 13, 11, 9, ICE);
  },
  "spear-1": (px, tile) => {
    px.disc(8, 8, 6, 6, GOLD);
    px.disc(8, 8, 4.8, 4.8, tile);
    px.rect(1, 7, 14, 2, "#bf8550");
    px.rect(12, 6, 3, 4, PALE);
  },
  "spear-2": (px) => {
    px.rect(7, 1, 2, 7, "#bf8550");
    px.poly([[4, 7], [12, 7], [8, 13]], PALE);
    px.line(2, 13, 5, 11, FIRE);
    px.line(13, 13, 10, 11, FIRE);
    px.rect(3, 14, 10, 1, GOLD);
  },
  "axe-0": (px) => {
    px.poly([[5, 2], [11, 2], [11, 6], [8, 9], [5, 6]], PALE);
    px.line(8, 9, 3, 12, FIRE);
    px.line(8, 9, 13, 12, FIRE);
    px.line(8, 9, 7, 14, GOLD);
    px.line(8, 9, 11, 14, GOLD);
  },
  "axe-1": (px, tile) => {
    px.disc(8, 8, 6, 6, "#6b6486");
    px.disc(8, 8, 4.8, 4.8, tile);
    px.line(5, 12, 10, 5, "#bf8550", 2);
    px.poly([[8, 2], [14, 4], [12, 9], [9, 6]], PALE);
  },
  "axe-2": (px) => {
    px.poly([[8, 1], [12, 6], [13, 11], [8, 15], [3, 11], [4, 6], [6, 7]], RED);
    px.poly([[8, 6], [11, 11], [8, 14], [5, 11]], GOLD);
  },
  "daggers-0": (px) => {
    px.disc(6, 5, 3, 3, "#6b6486");
    px.poly([[2, 14], [3, 8], [9, 8], [10, 14]], "#6b6486");
    px.line(9, 10, 14, 5, PALE);
    px.set(5, 5, RED);
    px.set(7, 5, RED);
  },
  "daggers-1": (px) => {
    for (const [x, y] of [[4, 3], [8, 2], [12, 3]]) px.line(8, 13, x, y, GREEN, 1);
    for (const [x, y] of [[3, 3], [7, 2], [12, 3]]) px.rect(x, y, 2, 3, PALE);
    px.rect(7, 12, 3, 2, GOLD);
  },
  "daggers-2": (px) => {
    for (const [a, b, c, d] of [[2, 4, 12, 13], [4, 2, 14, 11], [13, 3, 3, 13], [2, 9, 13, 6]]) px.line(a, b, c, d, PALE);
    px.rect(7, 7, 2, 2, RED);
  },
  "bow-0": (px) => {
    for (const [x, y] of [[13, 3], [14, 8], [13, 13]]) {
      px.line(2, 8, x, y, "#bf8550");
      px.rect(x - 1, y - 1, 2, 2, PALE);
    }
  },
  "bow-1": (px) => {
    px.line(8, 2, 8, 14, ICE);
    px.line(3, 5, 13, 11, ICE);
    px.line(3, 11, 13, 5, ICE);
    px.rect(7, 7, 3, 3, PALE);
  },
  "bow-2": (px) => {
    for (const [x, y] of [[4, 7], [8, 11], [12, 8]]) {
      px.line(x, y - 6, x, y, "#bf8550");
      px.poly([[x - 1.5, y], [x + 2.5, y], [x + 0.5, y + 3.5]], PALE);
    }
  },
  "staff-0": (px) => px.poly([[9, 1], [3, 9], [7, 9], [5, 15], [13, 6], [9, 6], [12, 1]], GOLD),
  "staff-1": (px, tile) => {
    px.disc(8, 8, 6.4, 6.4, SKY);
    px.disc(8, 8, 5, 5, tile);
    px.disc(8, 8, 2.4, 2.4, ICE);
    px.rect(4, 4, 2, 1, PALE);
  },
  "staff-2": (px) => {
    px.line(13, 2, 9, 6, GOLD, 2);
    px.line(9, 1, 6, 6, FIRE, 2);
    px.line(14, 7, 10, 9, FIRE, 2);
    px.disc(6, 10, 4, 4, RED);
    px.disc(5.5, 10.5, 2.4, 2.4, GOLD);
  },
};

function skillIcon(name: string) {
  const ultimate = name.endsWith("-2");
  const back = ultimate ? "#4a2f45" : "#363050";
  const inner = new Pixels(16, 16);
  inner.rect(0, 0, 16, 16, back);
  SKILL_ART[name](inner, back);
  return frame(inner, back, ultimate);
}

/** Small pictures for passive talents, drawn as character maps. */
const TALENT: Record<string, string[]> = {
  drop: ["...k....", "..kck...", "..kck...", ".kccbk..", "kcwccbk.", "kcwcbbk.", "kccbbBk.", ".kbbBk..", "..kkk..."],
  clock: ["..kkkk..", ".kwwwwk.", "kwwkwwsk", "kwwkwwsk", "kwwkkksk", "kwwwwwsk", "kwwwwssk", ".kssssk.", "..kkkk.."],
  skull: ["..kkkkk..", ".kwwwwsk.", "kwwwwwwsk", "kwkkwkksk", "kwkkwkksk", "kwwwkwwsk", ".kswwwsk.", ".kwkwkwk.", "..kkkkk.."],
  crown: ["k...k...k", "kyk.y.kyk", "kyykykyyk", "kyyyyyyyk", "ky1yyy1yk", "kyyyyyyYk", "kYYYYYYYk", "kkkkkkkkk"],
  flame: ["...k....", "..kok...", "..kook..", ".kooyok.", ".koyyok.", "koy33yok", "koy33yok", ".koyyok.", "..kkkk.."],
  snow: ["....k....", ".k.k2k.k.", "k2kk2kk2k", ".kk222kk.", "k222w222k", ".kk222kk.", "k2kk2kk2k", ".k.k2k.k.", "....k...."],
  star: ["....k....", "...kyk...", "kkkkyYkkk", "kyyyyyyYk", ".kyyyyYk.", "..kyyYk..", ".kyYkYYk.", ".kk...kk."],
  thorn: ["....k....", "...ksk...", ".k.ksk.k.", "ksksskskk", ".ksssssk.", "kssswsssk", ".ksssssk.", "kk.ksk.kk", "....k...."],
};

/** One white shape per kind of skill, painted on a tile of its element. */
const GLYPHS: Record<string, (px: Pixels, c: string) => void> = {
  nova: (px, c) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      px.line(8 + Math.cos(a) * 3, 8 + Math.sin(a) * 3, 8 + Math.cos(a) * 6, 8 + Math.sin(a) * 6, i % 2 ? c : PALE);
    }
    px.disc(8, 8, 2.4, 2.4, PALE);
  },
  fan: (px, c) => {
    for (const [x, y] of [[5, 2], [12, 3], [14, 10]]) {
      px.line(2, 13, x, y, c);
      px.rect(x - 1, y - 1, 3, 3, PALE);
    }
    px.rect(1, 12, 3, 3, c);
  },
  ring: (px, c) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      px.line(8 + Math.cos(a) * 4, 8 + Math.sin(a) * 4, 8 + Math.cos(a) * 6.5, 8 + Math.sin(a) * 6.5, PALE, 2);
    }
    px.disc(8, 8, 2.2, 2.2, c);
  },
  rain: (px, c) => {
    for (const [x, y] of [[3, 2], [8, 5], [12, 1]]) {
      px.line(x + 2, y, x, y + 6, c);
      px.rect(x - 1, y + 6, 3, 3, PALE);
    }
    px.rect(1, 14, 14, 1, c);
  },
  rush: (px, c) => {
    px.poly([[15, 8], [8, 2], [8, 6], [3, 6], [3, 10], [8, 10], [8, 14]], PALE);
    px.line(1, 4, 5, 4, c);
    px.line(1, 12, 5, 12, c);
  },
  buff: (px, c) => {
    px.poly([[8, 1], [14, 7], [10, 7], [10, 11], [6, 11], [6, 7], [2, 7]], PALE);
    px.rect(6, 12, 4, 1, c);
    px.rect(6, 14, 4, 1, c);
  },
  field: (px, c) => {
    px.disc(8, 11, 7, 3.6, c);
    px.disc(8, 11, 4.5, 2, PALE);
    for (const [x, y] of [[4, 3], [8, 1], [12, 4]]) px.line(x, y, x, y + 4, PALE);
  },
  chain: (px, c) => px.poly([[10, 1], [3, 9], [7, 9], [5, 15], [13, 6], [9, 6], [12, 1]], c),
  blink: (px, c) => {
    px.line(2, 3, 13, 13, PALE, 2);
    px.line(13, 2, 3, 13, c, 2);
    px.rect(7, 7, 3, 3, PALE);
  },
  leap: (px, c) => {
    px.poly([[8, 12], [3, 6], [6, 6], [6, 1], [10, 1], [10, 6], [13, 6]], PALE);
    px.line(1, 14, 5, 12, c);
    px.line(15, 14, 11, 12, c);
    px.rect(3, 14, 11, 1, c);
  },
  orbit: (px, c) => {
    for (let a = 0; a < 6.28; a += 0.25) px.set(8 + Math.cos(a) * 6, 8 + Math.sin(a) * 5, c);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - 1.5;
      px.disc(8 + Math.cos(a) * 6, 8 + Math.sin(a) * 5, 2.2, 2.2, PALE);
    }
  },
  sentry: (px, c) => {
    px.disc(8, 6, 4, 4, c);
    px.rect(6, 5, 1, 2, PALE);
    px.rect(9, 5, 1, 2, PALE);
    px.poly([[4, 15], [8, 9], [12, 15]], c);
    px.line(1, 3, 4, 5, PALE);
    px.line(15, 3, 12, 5, PALE);
  },
  beam: (px, c) => {
    px.poly([[1, 13], [3, 15], [15, 3], [13, 1]], c);
    px.line(2, 14, 14, 2, PALE);
    px.disc(3, 13, 2.6, 2.6, PALE);
  },
};

function glyphIcon(glyph: string, element: keyof typeof ELEMENTS, ultimate: boolean) {
  const color = ELEMENTS[element];
  const inner = new Pixels(16, 16);
  GLYPHS[glyph](inner, color);
  return frame(inner.outline(), mix(color, INK, 0.72), ultimate);
}

/** Frames a 16 pixel picture; ultimates get a gold edge. */
function frame(inner: Pixels, back: string, ultimate: boolean) {
  const px = new Pixels(18, 18);
  px.rect(0, 0, 18, 18, ultimate ? GOLD : INK);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px.set(x + 1, y + 1, inner.get(x, y) ?? back);
  const out = px.canvas();
  const ctx = out.getContext("2d")!;
  for (const [x, y] of [[0, 0], [17, 0], [0, 17], [17, 17]]) ctx.clearRect(x, y, 1, 1);
  return out;
}

/** A wooden stand holding a spear, a sword and an axe. */
function rack() {
  const px = new Pixels(22, 23);
  px.rect(2, 11, 2, 11, "#8a5638");
  px.rect(18, 11, 2, 11, "#5a3630");
  px.rect(6, 4, 1, 17, "#bf8550");
  px.poly([[6.5, 0.5], [9, 5], [6.5, 6.5], [4, 5]], "#d3d0cc");
  px.rect(10, 4, 1, 11, "#f4ecd8");
  px.rect(11, 4, 1, 11, "#a7a1b3");
  px.rect(8, 15, 6, 1, "#f5cb5c");
  px.rect(10, 16, 2, 4, "#5a3630");
  px.rect(15, 3, 1, 18, "#8a5638");
  px.poly([[16, 4], [20.5, 2], [20.5, 11], [16, 9]], "#a7a1b3");
  px.poly([[15, 4], [12.5, 6.5], [15, 9]], "#cbc8c6");
  px.rect(2, 13, 18, 1, "#bf8550");
  px.rect(1, 19, 20, 3, "#8a5638");
  px.rect(1, 19, 20, 1, "#bf8550");
  return px.outline().canvas();
}

const cache = new Map<string, HTMLCanvasElement>();

export function sprite(name: string): HTMLCanvasElement {
  let out = cache.get(name);
  if (out) return out;
  if (name === "rack") out = rack();
  else if (name.startsWith("sk-")) {
    const [, glyph, element] = name.split("-");
    out = glyphIcon(glyph, element as keyof typeof ELEMENTS, Object.values(ABILITIES).some((a) => a.ultimate && a.icon === name));
  }
  else if (name in SKILL_ART) out = skillIcon(name);
  else if (isWeaponId(name)) out = weaponIcon(name);
  else {
    const rows = MAPS[name] ?? TALENT[name];
    const px = new Pixels(Math.max(...rows.map((r) => r.length)), rows.length);
    px.stamp(rows, 0, 0, PALETTE);
    out = px.canvas();
  }
  cache.set(name, out);
  return out;
}

const shadows = new Map<number, HTMLCanvasElement>();

/** A flat oval that sits under anything standing on the floor. */
export function shadow(w: number) {
  let out = shadows.get(w);
  if (out) return out;
  const h = Math.max(3, Math.round(w / 3));
  out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d")!;
  ctx.fillStyle = "rgba(8,5,14,0.5)";
  for (let y = 0; y < h; y++) {
    const t = (y + 0.5) / h - 0.5;
    const half = Math.round((w / 2) * Math.sqrt(Math.max(0, 1 - 4 * t * t)));
    ctx.fillRect(Math.floor(w / 2) - half, y, half * 2, 1);
  }
  shadows.set(w, out);
  return out;
}
