/** Every monster is painted here, frame by frame, from shaded shapes. */

import type { MonsterKind } from "../game/config";
import { INK, Pixels, type Ramp } from "./pixels";

export type MonsterState = "idle" | "move" | "windup" | "strike";

export interface MonsterArt {
  idle: HTMLCanvasElement[];
  move: HTMLCanvasElement[];
  windup: HTMLCanvasElement;
  strike: HTMLCanvasElement;
}

type Painter = (state: MonsterState, f: number, ramps: Ramp[]) => Pixels;

const R = {
  green: ["#1f4a3a", "#2f6847", "#5fae4b", "#b4de6c"],
  blue: ["#1c2c58", "#29477f", "#4384d3", "#84dbe2"],
  amber: ["#6b1f33", "#b8432f", "#ec8a35", "#ffd46a"],
  violet: ["#30194f", "#553180", "#9c62cf", "#dc9be8"],
  crimson: ["#45102a", "#7d2036", "#cf3b40", "#ff8366"],
  steel: ["#2a2740", "#56536b", "#8c8a96", "#cbc8c6"],
  slate: ["#1f1c2b", "#3d3a52", "#625f7a", "#9b98b0"],
  rust: ["#331a1e", "#5e2f2c", "#8f4a35", "#c57346"],
  hide: ["#2b1822", "#522f33", "#8a5638", "#bf8550"],
  bone: ["#6a6178", "#a49cae", "#dbd4c6", "#fbf3df"],
  sea: ["#2a4a66", "#4a7f9e", "#8fcbd3", "#dbfbf6"],
  char: ["#5a3426", "#9a6a3e", "#d9ae6a", "#f8e2ad"],
  rose: ["#5c3458", "#9a628c", "#d7a6c4", "#fbe0ee"],
  gold: ["#6e3f22", "#b3762c", "#f5cb5c", "#fff2b0"],
} satisfies Record<string, Ramp>;

/** Which foot is forward: 1, 0 or -1. */
const stride = (state: MonsterState, f: number) => (state === "move" ? [1, 0, -1, 0][f] : 0);
/** Vertical body offset for walking and breathing. */
const bobOf = (state: MonsterState, f: number) => (state === "move" ? (f % 2 ? -1 : 0) : state === "idle" ? f : 0);

/**
 * Paints the left half of a 16 pixel creature and mirrors it, one tone darker,
 * so it reads as lit from the left. 0 to 3 use the first ramp, 4 to 7 the second.
 */
function mirror(px: Pixels, rows: string[], y: number, a: Ramp, b: Ramp) {
  const flat: Record<string, [string, string]> = {
    k: [INK, INK],
    w: ["#fbf3df", "#cbc0b4"],
    r: ["#ff5b49", "#ff5b49"],
    y: ["#f5cb5c", "#b3762c"],
    e: [b[3], b[3]],
    f: ["#cf3b40", "#cf3b40"],
  };
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const tone = Number(row[i]);
      const ramp = tone > 3 ? b : a;
      const pair = Number.isNaN(tone) ? flat[row[i]] : [ramp[tone % 4], ramp[Math.max(0, (tone % 4) - 1)]];
      if (!pair) continue;
      px.set(i, y + j, pair[0]);
      px.set(15 - i, y + j, pair[1]);
    }
  });
}

/* ------------------------------------------- everyday monsters, 16 by 16 */

const small = () => new Pixels(16, 16);

const slime: Painter = (state, f, [body]) => {
  const px = small();
  const squash = state === "idle" ? f : state === "move" ? [-1, -2, 0, 1][f] : state === "windup" ? 1 : -1;
  const rx = 6.2 + squash * 0.4;
  const ry = 6.4 - squash * 0.7;
  const cy = 15 - ry * 0.7;
  px.ball(8, cy, rx, ry, body, 15);
  const top = Math.round(cy - ry);
  px.rect(5, top + 2, 2, 1, "#ffffff");
  px.set(4, top + 3, "#ffffff");
  const eye = Math.round(cy - 1);
  for (const x of [5, 10]) px.rect(x, eye, 1, 2, INK);
  if (state === "windup" || state === "strike") px.rect(7, eye + 2, 2, 2, INK);
  else px.rect(7, eye + 2, 2, 1, INK);
  return px.outline();
};

const BAT_UP = [".3......", ".23..3..", ".2233.33", "..222233", "..122r33", "...1.233", "......kw", ".......1"];
const BAT_FLAT = ["......3.", ".....33.", ".3332233", "32222r33", "1211.233", "1.1...kw", ".......1"];
const BAT_DOWN = ["......3.", ".....33.", "....2233", ".3322r33", ".3221233", ".21...kw", ".21....1", ".1......"];

const bat: Painter = (state, f, [fur, skin]) => {
  const px = small();
  const wings = state === "windup" ? BAT_UP : state === "strike" ? BAT_DOWN : [BAT_UP, BAT_FLAT, BAT_DOWN, BAT_FLAT][state === "idle" ? f * 2 : f];
  mirror(px, wings, 4, fur, skin);
  return px.outline();
};

const skeleton: Painter = (state, f, [bone, cloth]) => {
  const px = small();
  const step = stride(state, f);
  for (const [x, lifted] of [[5, step > 0], [9, step < 0]] as const) {
    px.rect(x, 12, 1, lifted ? 1 : 2, bone[1]);
    px.rect(x, lifted ? 13 : 14, 2, 1, bone[2]);
  }
  mirror(px, [".....333", "....3333", "....3kk3", "....3kr3", "....2333", ".....k2k", "....3223", ".....k2k", ".....232", ".....665", "......54"], 1, bone, cloth);
  // Round shield on one arm, sword in the other: raised, then brought down.
  px.ball(3.5, 10, 2.2, 2.6, cloth);
  px.set(3, 9, "#f5cb5c");
  const [hx, hy, tx, ty] = state === "windup" ? [12, 6, 14, 1] : state === "strike" ? [12, 9, 14, 14] : [12, 10, 13, 5];
  px.line(11, 8, hx, hy, bone[1]);
  px.line(hx, hy, tx, ty, "#cbc8c6");
  px.set(hx, hy, "#b3762c");
  return px.outline();
};

const cultist: Painter = (state, f, [robe, glow]) => {
  const px = small();
  const casting = state === "windup" || state === "strike";
  mirror(px, ["......33", ".....233", "....2333", "....23kk", "....2kek", "....2kkk", "....122k", "...1222y", "...1222y", "...1122y", "...1222y", "..11222y", "..11222y", "..yyyyyy"], 1, robe, glow);
  if (stride(state, f)) px.set(stride(state, f) > 0 ? 2 : 13, 14, robe[0]);
  const top = casting ? 2 : 4 + (f % 2);
  px.line(13, top + 1, 13, casting ? 11 : 14, "#8a5638");
  px.ball(13.5, top, 1.6, 1.6, glow);
  px.set(12, casting ? 7 : 10, "#ecba94");
  px.set(casting ? 2 : 3, casting ? 7 : 10, "#ecba94");
  if (casting) {
    px.set(2, 4, glow[3]);
    px.set(4, 2, glow[2]);
  }
  return px.outline();
};

const gnasher: Painter = (state, f, [hide, horn]) => {
  const px = small();
  const step = stride(state, f);
  const low = state === "windup" ? 1 : 0;
  for (const [x, lifted] of [[4, step > 0], [9, step < 0]] as const) {
    px.rect(x, 12, 3, lifted ? 1 : 2, hide[1]);
    px.rect(x, lifted ? 13 : 14, 3, 1, "#fbf3df");
  }
  const gape = state === "strike" || state === "windup";
  mirror(
    px,
    ["7.......", "77......", "677..222", ".6722333", "..122233", "..1yy223", ".12kyy22", ".1222222", gape ? ".12wkwkw" : ".122kkkk", gape ? ".11kfffk" : ".12wkwkw", gape ? "..1kwkwk" : "..122222", "...11222"],
    1 + low,
    hide,
    horn,
  );
  return px.outline();
};

const wraith: Painter = (state, f, [veil, glow]) => {
  const px = small();
  const raised = state === "windup" || state === "strike";
  mirror(px, ["......23", ".....233", "....2333", "....23kk", "....2kek", "....2kkk", raised ? "w..122kk" : "...1222k", raised ? "12122222" : "..122223", raised ? "..122223" : "w1122223", "..122222", "...12222"], 1, veil, glow);
  // The hem ripples as it drifts.
  const tails = [[0, 3, 1, 2, 3, 1, 2, 0], [2, 1, 3, 0, 1, 3, 1, 2]][f % 2];
  tails.forEach((length, i) => px.rect(4 + i, 12, 1, Math.min(3, length), i < 4 ? veil[2] : veil[1]));
  return px.outline();
};

const golem: Painter = (state, f, [stone, core]) => {
  const px = small();
  const step = stride(state, f);
  for (const [x, lifted] of [[4, step > 0], [9, step < 0]] as const) {
    px.rect(x, 12, 3, lifted ? 2 : 3, stone[1]);
    px.rect(x, 12, 1, lifted ? 2 : 3, stone[2]);
  }
  mirror(px, ["....2333", "....23ek", "....1222", "...11111", "...12233", "...12256", "...11257", "...11225", "....1122", "....1111"], 2, stone, core);
  const fists = state === "windup" ? 0 : state === "strike" ? 10 : 8;
  mirror(px, state === "windup" ? [".333....", ".322....", ".211....", ".122....", ".112...."] : [".233....", ".322....", ".211....", ".322....", ".221....", ".110...."], state === "windup" ? 1 : fists - 2, stone, core);
  return px.outline();
};

const spider: Painter = (state, f, [shell, mark]) => {
  const px = small();
  const lift = state === "move" ? (f % 2 ? 1 : 0) : 0;
  const rear = state === "windup" ? 2 : state === "strike" ? -1 : 0;
  for (const side of [-1, 1]) {
    const col = (dx: number) => (side < 0 ? 8 - dx : 7 + dx);
    const legs: Array<[number, number, number]> = [[4, 3 - rear, 8], [6, 5, 11], [6, 8, 14], [4, 10, 14]];
    legs.forEach(([dx, knee, foot], i) => {
      const up = (i + (side < 0 ? 0 : 1)) % 2 === lift ? 1 : 0;
      px.line(col(2), 8, col(dx), knee, shell[2]);
      px.line(col(dx), knee, col(Math.min(7, dx + 1)), foot - up, shell[1]);
    });
  }
  px.ball(8, 7, 3.6, 3.8, shell);
  px.rect(7, 5, 2, 2, mark[2]);
  px.set(7, 5, mark[3]);
  px.ball(8, 11, 2.8, 2.6, shell);
  px.set(6, 11, "#ff5b49");
  px.set(9, 11, "#ff5b49");
  px.set(7, 10, "#ff5b49");
  px.set(8, 10, "#ff5b49");
  px.set(6, 13, "#fbf3df");
  px.set(9, 13, "#fbf3df");
  return px.outline();
};

/* ------------------------------------------------------------------ bosses */

const gullet: Painter = (state, f, [body, gold]) => {
  const px = new Pixels(48, 44);
  const squash = state === "idle" ? f : state === "move" ? [0, 1, 2, 1][f] : state === "windup" ? 3 : -3;
  const rx = 21 + squash * 0.6;
  const ry = 18 - squash;
  const floor = 43;
  const cy = floor - ry * 0.66;
  px.ball(24, cy, rx, ry, body, floor);
  // Somebody it has not finished digesting.
  px.disc(36, cy + 6, 5, 4.5, body[1]);
  px.rect(34, cy + 5, 2, 2, body[0]);
  px.rect(37, cy + 5, 2, 2, body[0]);
  px.rect(35, cy + 8, 3, 1, body[0]);
  for (const [x, dy, r] of [[8, 5, 2.2], [40, -5, 1.6], [13, -8, 1.3]]) px.disc(x, cy + dy, r, r, body[3]);
  px.disc(13, cy - ry * 0.5, 3.5, 2.4, "#eaffd6");
  for (const side of [-1, 1]) {
    const x = 24 + side * 8;
    px.disc(x, cy - 4, 4, 4, "#fbf3df");
    px.disc(x - side * 0.5, cy - 3.4, 2.4, 2.6, "#cf3b40");
    px.rect(Math.round(x - 1), Math.round(cy - 5), 2, 3, INK);
    px.line(Math.round(x + side * 5), Math.round(cy - 11), Math.round(x - side * 3), Math.round(cy - 7), body[0], 2);
  }
  const open = state === "windup" || state === "strike" ? 2 : 0;
  const mouth = Math.round(cy + 2);
  px.poly([[11, mouth], [37, mouth], [33, mouth + 8 + open], [24, mouth + 10 + open], [15, mouth + 8 + open]], "#3a0f24");
  px.disc(24, mouth + 7 + open, 7, 2.4, "#cf3b40");
  for (let x = 13; x < 34; x += 4) px.poly([[x, mouth], [x + 3.4, mouth], [x + 1.7, mouth + 3.8]], "#fbf3df");
  for (let x = 17; x < 30; x += 5) px.poly([[x, mouth + 9 + open], [x + 3, mouth + 9 + open], [x + 1.5, mouth + 5 + open]], "#fbf3df");
  const crown = Math.round(cy - ry) + 4;
  px.poly(
    [[16, crown], [15, crown - 9], [20, crown - 4], [24, crown - 11], [28, crown - 4], [33, crown - 9], [32, crown]],
    (x) => (x < 24 ? gold[2] : gold[1]),
  );
  px.rect(16, crown - 2, 16, 2, gold[1]);
  px.rect(16, crown - 2, 16, 1, gold[3]);
  px.rect(23, crown - 7, 2, 2, "#cf3b40");
  px.rect(18, crown - 4, 1, 2, "#84dbe2");
  px.rect(29, crown - 4, 1, 2, "#84dbe2");
  return px.outline();
};

const abbot: Painter = (state, f, [robe, bone, gold]) => {
  const px = new Pixels(46, 54);
  const y = state === "idle" || state === "move" ? f % 2 : 0;
  const casting = state === "windup" || state === "strike";
  px.poly([[13, 24 + y], [31, 24 + y], [39, 52], [5, 52]], (x) => (x < 14 ? robe[3] : x < 25 ? robe[2] : x < 32 ? robe[1] : robe[0]));
  px.line(12, 34, 9, 51, robe[1]);
  px.line(16, 38, 15, 51, robe[1]);
  px.line(30, 38, 31, 51, robe[0]);
  px.rect(5, 50, 35, 2, gold[1]);
  px.rect(5, 50, 35, 1, gold[2]);
  // Stole, stitched with cold runes.
  px.rect(19, 25 + y, 6, 25 - y, gold[2]);
  px.rect(19, 25 + y, 1, 25 - y, gold[3]);
  px.rect(24, 25 + y, 1, 25 - y, gold[1]);
  for (let row = 29; row < 48; row += 6) {
    px.rect(21, row + y, 2, 2, "#4384d3");
    px.set(21, row + y, "#dbfbf6");
  }
  px.ball(12, 25.5 + y, 6.5, 4.5, gold);
  px.ball(32, 25.5 + y, 6.5, 4.5, gold);
  // Skull under a tall mitre.
  px.ball(22, 17 + y, 7.5, 7, bone);
  px.rect(18, 23 + y, 8, 3, bone[2]);
  for (const x of [19, 21, 23]) px.rect(x, 23 + y, 1, 2, INK);
  px.rect(17, 16 + y, 4, 4, INK);
  px.rect(23, 16 + y, 4, 4, INK);
  px.rect(18, 17 + y, 2, 2, "#a6f5ff");
  px.rect(24, 17 + y, 2, 2, "#a6f5ff");
  px.rect(21, 21 + y, 2, 1, INK);
  px.poly([[14, 13 + y], [15, 6 + y], [22, y], [29, 6 + y], [30, 13 + y]], (x) => (x < 22 ? bone[3] : bone[2]));
  px.rect(14, 11 + y, 16, 2, gold[2]);
  px.rect(21, 3 + y, 2, 7, "#cf3b40");
  px.rect(19, 5 + y, 6, 2, "#cf3b40");
  const hand = casting ? 15 : 38 + y;
  px.poly([[9, 26 + y], [14, 28 + y], [8, hand + 3], [2, hand + 1]], robe[2]);
  px.poly([[35, 26 + y], [30, 28 + y], [36, hand + 3], [42, hand + 1]], robe[1]);
  px.ball(4.5, hand, 2.6, 2.6, bone);
  // Crozier.
  px.line(41, casting ? 8 : 10 + y, 41, casting ? 36 : 52, gold[2], 2);
  px.disc(40, 7 + y, 4.5, 4.5, gold[2]);
  px.disc(40, 7 + y, 2.8, 2.8, "#0e0a17");
  px.ball(40, 7 + y, 2, 2, R.sea);
  px.ball(39.5, hand, 2.6, 2.6, bone);
  if (casting) {
    for (const [x, row] of [[2, 9], [8, 7], [5, 4], [36, 2], [44, 14]]) px.rect(x, row, 2, 2, "#a6f5ff");
  }
  return px.outline();
};

const slagheart: Painter = (state, f, [iron, fire]) => {
  const px = new Pixels(58, 52);
  const step = stride(state, f);
  const y = state === "strike" ? 2 : bobOf(state, f);
  px.block(17, 40 - (step > 0 ? 2 : 0), 10, 11, iron);
  px.block(31, 40 - (step < 0 ? 2 : 0), 10, 11, iron);
  // Chimneys, always smoking.
  for (const x of [13, 38]) {
    px.block(x, 4 + y, 7, 14, iron);
    px.rect(x - 1, 4 + y, 9, 2, iron[3]);
    px.rect(x + 2, 1 + y + (f % 2), 2, 2, fire[2]);
    px.set(x + 4, y + (f % 3), fire[3]);
  }
  px.block(13, 14 + y, 32, 28, iron);
  for (const [x, row] of [[15, 16], [41, 16], [15, 38], [41, 38]]) px.rect(x, row + y, 2, 2, iron[3]);
  // Furnace mouth.
  px.rect(19, 20 + y, 20, 16, INK);
  const heat = [fire[0], fire[1], fire[1], fire[2], fire[2], fire[3]];
  for (let i = 0; i < 12; i++) px.rect(20, 23 + y + i, 18, 1, heat[Math.min(5, Math.floor(i / 2) + (f % 2 && i % 3 === 0 ? 1 : 0))]);
  for (let x = 23; x < 37; x += 4) px.rect(x, 20 + y, 2, 16, iron[0]);
  px.block(22, 6 + y, 14, 11, iron);
  px.rect(24, 10 + y, 10, 3, INK);
  px.rect(25, 11 + y, 3, 1, fire[3]);
  px.rect(30, 11 + y, 3, 1, fire[3]);
  for (const side of [-1, 1]) {
    const cx = 29 + side * 20;
    if (state === "windup") {
      px.ball(cx - side, 17, 8, 7, iron);
      px.block(cx - 4, 6, 8, 11, iron);
      px.ball(cx, 8, 8, 7, iron);
      px.rect(cx - 3, 7, 6, 2, fire[2]);
    } else {
      const drop = state === "strike" ? 3 : 0;
      px.ball(cx - side, 19 + y + drop, 8, 7, iron);
      px.block(cx - 4, 22 + y + drop, 8, 12, iron);
      px.ball(cx, 37 + y + drop, 8, 7, iron);
      px.rect(cx - 4, 36 + y + drop, 8, 2, fire[1]);
      px.rect(cx - 2, 36 + y + drop, 2, 2, fire[2]);
    }
  }
  return px.outline();
};

const hollowking: Painter = (state, f, [cape, gold, bone]) => {
  const px = new Pixels(54, 58);
  const phase = state === "move" || state === "idle" ? f : 0;
  const wave = (i: number) => [0, 2, 0, -2][(phase + i) % 4];
  const casting = state === "windup" || state === "strike";
  px.poly(
    [[18, 20], [36, 20], [46, 34], [50, 48], [46, 52 + wave(0)], [42, 46], [38, 55 + wave(1)], [33, 48], [28, 56 + wave(2)], [23, 48], [17, 55 + wave(3)], [13, 46], [8, 52 + wave(0)], [4, 48], [8, 34]],
    (x) => (x < 16 ? cape[3] : x < 27 ? cape[2] : x < 40 ? cape[1] : cape[0]),
  );
  px.poly([[22, 30], [32, 30], [36, 50 + wave(2)], [27, 45], [18, 50 + wave(0)]], "#0e0a17");
  px.poly([[19, 24], [35, 24], [32, 38], [27, 43], [22, 38]], (x) => (x < 27 ? R.slate[1] : R.slate[0]));
  px.line(19, 24, 27, 33, gold[2]);
  px.line(34, 24, 27, 33, gold[1]);
  px.disc(27, 35, 2.5, 2.5, "#ff8df1");
  px.set(26, 34, "#ffffff");
  for (const side of [-1, 1]) {
    const cx = 27 + side * 11;
    px.poly([[cx - 3, 23], [cx + side * 7, 13], [cx + 3, 23]], side < 0 ? gold[2] : gold[1]);
    px.ball(cx, 25, 6, 4.5, gold);
  }
  px.ball(27, 16, 8.5, 9, cape);
  px.disc(27, 18, 6, 6.5, "#0e0a17");
  px.disc(27, 17.5, 4.6, 4, bone[2]);
  px.rect(23, 16, 3, 2, INK);
  px.rect(28, 16, 3, 2, INK);
  px.set(24, 16, "#ff8df1");
  px.set(29, 16, "#ff8df1");
  for (let x = 24; x < 31; x += 2) px.set(x, 20, INK);
  px.poly([[18, 11], [17, 1], [21, 7], [24, 0], [27, 6], [30, 0], [33, 7], [37, 1], [36, 11]], (x) => (x < 27 ? gold[2] : gold[1]));
  px.rect(19, 9, 17, 2, gold[1]);
  px.rect(26, 8, 2, 2, "#ff8df1");
  const hand = casting ? 11 : 36 + wave(1) / 2;
  for (const side of [-1, 1]) {
    const x = (dx: number) => 27 + side * dx;
    px.poly([[x(12), 24], [x(15), 29], [x(22), hand + 3], [x(19), hand - 2]], side < 0 ? cape[2] : cape[1]);
    px.ball(x(21), hand, 3, 3, bone);
    for (const dx of [19, 21, 23]) px.rect(Math.floor(x(dx) - 0.5), hand + 2, 1, 3, bone[3]);
    if (casting) px.ball(x(21), hand - 6, 3, 3, R.rose);
  }
  return px.outline();
};

const pharaoh: Painter = (state, f, [gold, cloth, wrap]) => {
  const px = new Pixels(46, 54);
  const y = state === "idle" || state === "move" ? f % 2 : 0;
  const casting = state === "windup" || state === "strike";
  // Wrapped legs under a pleated kilt.
  for (const x of [15, 24]) {
    px.rect(x, 40, 7, 12, wrap[2]);
    for (let row = 41; row < 52; row += 3) px.line(x, row + 1, x + 6, row - 1, wrap[1]);
    px.rect(x - 1, 51, 9, 2, gold[1]);
  }
  px.poly([[14, 32 + y], [32, 32 + y], [36, 45], [10, 45]], (x) => (x % 3 === 0 ? wrap[1] : x < 25 ? wrap[3] : wrap[2]));
  px.poly([[20, 32 + y], [26, 32 + y], [28, 47], [18, 47]], (x) => (x < 23 ? gold[2] : gold[1]));
  px.block(14, 21 + y, 18, 12, wrap);
  for (let row = 23; row < 32; row += 3) px.line(15, row + 1 + y, 30, row - 1 + y, wrap[1]);
  // Broad jewelled collar.
  px.poly([[9, 20 + y], [37, 20 + y], [33, 27 + y], [23, 30 + y], [13, 27 + y]], (x) => (x < 23 ? gold[2] : gold[1]));
  for (let x = 12; x < 35; x += 3) px.rect(x, 22 + y, 2, 2, x % 2 ? cloth[2] : "#cf3b40");
  // Striped headdress around a golden mask.
  px.poly([[13, 5 + y], [23, 1 + y], [33, 5 + y], [38, 24 + y], [30, 25 + y], [16, 25 + y], [8, 24 + y]], (_x, row) => ((row + y) % 4 < 2 ? gold[2] : cloth[1]));
  px.ball(23, 13 + y, 7.5, 9, gold);
  for (const x of [17, 25]) {
    px.rect(x, 12 + y, 5, 2, INK);
    px.rect(x + 1, 12 + y, 2, 1, "#a6f5ff");
    px.set(x + (x < 20 ? -1 : 5), 13 + y, INK);
  }
  px.rect(21, 18 + y, 4, 1, gold[0]);
  px.rect(22, 21 + y, 2, 5, cloth[1]);
  px.poly([[21, 5 + y], [22, 0], [25, 0], [25, 5 + y]], cloth[2]);
  px.set(23, 1, "#ff5b49");
  // Crook and flail, crossed at rest and flung wide to cast.
  const hand = casting ? 14 : 30 + y;
  const spread = casting ? 19 : 13;
  for (const side of [-1, 1]) {
    const x = 23 + side * spread;
    px.poly([[23 + side * 8, 22 + y], [23 + side * 12, 24 + y], [x + side * 2, hand + 2], [x - side * 2, hand]], side < 0 ? wrap[3] : wrap[1]);
    px.line(x, hand + 8, x, hand - 9, gold[2], 2);
    if (side < 0) {
      px.line(x, hand - 9, x + 4, hand - 11, gold[2]);
      px.line(x + 4, hand - 11, x + 5, hand - 7, gold[2]);
    } else for (let i = 0; i < 3; i++) px.line(x, hand - 9, x - 4 + i * 4, hand - 3, cloth[3]);
    px.ball(x + 0.5, hand, 2.6, 2.6, wrap);
  }
  if (casting) for (const [x, row] of [[8, 4], [38, 5], [2, 24], [43, 26]]) px.rect(x, row, 2, 2, "#ffe37d");
  return px.outline();
};

const widow: Painter = (state, f, [ice, frost]) => {
  const px = new Pixels(58, 48);
  const step = state === "move" ? f % 2 : 0;
  const rear = state === "windup" ? 7 : state === "strike" ? -3 : 0;
  for (const side of [-1, 1]) {
    const col = (dx: number) => 29 + side * dx;
    const legs: Array<[number, number, number, number]> = [[14, 13 - rear, 19, 26 - rear * 2], [21, 10, 27, 32], [22, 17, 27, 42], [15, 25, 20, 46]];
    legs.forEach(([kx, ky, fx, fy], i) => {
      const up = (i + (side < 0 ? 0 : 1)) % 2 === step ? 2 : 0;
      px.line(col(6), 26, col(kx), ky, ice[2], 2);
      px.line(col(6), 27, col(kx), ky + 1, ice[0], 2);
      px.line(col(kx), ky, col(fx), Math.min(46, fy - up), ice[1], 2);
      px.rect(col(kx) - 1, ky - 1, 3, 2, frost[3]);
    });
  }
  const breath = state === "idle" ? f * 0.5 : 0;
  px.ball(29, 16, 14 + breath, 13 + breath, ice);
  // Ice crystals grow from her back.
  for (const [x, top, w] of [[21, 0, 3], [28, -3, 4], [35, 1, 3]]) {
    px.poly([[x - w, 11], [x, top + 3], [x + w, 11]], frost[2]);
    px.line(x, top + 5, x - 1, 10, frost[3]);
  }
  px.poly([[29, 13], [33, 18], [29, 23], [25, 18]], "#cf3b40");
  px.rect(28, 16, 2, 2, "#ff8366");
  px.ball(29, 32, 9, 8, ice);
  for (const [x, row, r] of [[24, 30, 2.4], [34, 30, 2.4], [28, 27, 1.4], [31, 27, 1.4]]) {
    px.disc(x, row, r, r, "#cf3b40");
    px.set(x - 1, row - 1, "#ffd7a0");
  }
  px.rect(24, 35, 10, 2, INK);
  for (const x of [25, 31]) px.poly([[x, 36], [x + 3, 36], [x + 1.5, state === "strike" || state === "windup" ? 44 : 41]], "#fbf3df");
  return px.outline();
};

const CAST: Record<MonsterKind, { paint: Painter; variants: Ramp[][] }> = {
  slime: { paint: slime, variants: [[R.green], [R.blue], [R.amber], [R.violet], [R.gold], [R.sea]] },
  bat: { paint: bat, variants: [[R.violet, R.violet], [R.blue, R.blue], [R.crimson, R.crimson], [R.steel, R.slate], [R.hide, R.rust], [R.sea, R.blue]] },
  skeleton: { paint: skeleton, variants: [[R.bone, R.green], [R.sea, R.blue], [R.char, R.crimson], [R.rose, R.violet], [R.char, R.gold], [R.bone, R.sea]] },
  cultist: { paint: cultist, variants: [[R.green, R.amber], [R.blue, R.sea], [R.crimson, R.gold], [R.violet, R.rose], [R.char, R.green], [R.sea, R.blue]] },
  gnasher: { paint: gnasher, variants: [[R.hide, R.bone], [R.slate, R.bone], [R.crimson, R.char], [R.violet, R.rose], [R.gold, R.bone], [R.steel, R.sea]] },
  wraith: { paint: wraith, variants: [[R.green, R.amber], [R.blue, R.sea], [R.amber, R.gold], [R.violet, R.rose], [R.char, R.gold], [R.sea, R.sea]] },
  golem: { paint: golem, variants: [[R.steel, R.gold], [R.slate, R.sea], [R.rust, R.amber], [R.slate, R.rose], [R.char, R.sea], [R.sea, R.blue]] },
  spider: { paint: spider, variants: [[R.slate, R.green], [R.slate, R.blue], [R.rust, R.amber], [R.violet, R.rose], [R.hide, R.gold], [R.blue, R.sea]] },
  gullet: { paint: gullet, variants: [[R.green, R.gold]] },
  abbot: { paint: abbot, variants: [[R.blue, R.bone, R.gold]] },
  slagheart: { paint: slagheart, variants: [[R.slate, R.amber]] },
  pharaoh: { paint: pharaoh, variants: [[R.gold, R.blue, R.char]] },
  widow: { paint: widow, variants: [[R.blue, R.sea]] },
  hollowking: { paint: hollowking, variants: [[R.violet, R.gold, R.bone]] },
};

const cache = new Map<string, MonsterArt>();

export function monsterArt(kind: MonsterKind, variant: number): MonsterArt {
  const { paint, variants } = CAST[kind];
  const v = variant % variants.length;
  const key = `${kind}:${v}`;
  let art = cache.get(key);
  if (!art) {
    const frame = (state: MonsterState, f = 0) => paint(state, f, variants[v]).canvas();
    art = {
      idle: [frame("idle", 0), frame("idle", 1)],
      move: [0, 1, 2, 3].map((f) => frame("move", f)),
      windup: frame("windup"),
      strike: frame("strike"),
    };
    cache.set(key, art);
  }
  return art;
}
