/**
 * The hero is a strict 16 by 16 sprite assembled from layers (cape, legs,
 * outfit, arms, head, face, beard, hair, headgear), recoloured to the player's
 * choices and then given a single outline, so any combination reads as one figure.
 */

import { INK, Pixels, flipped, mix } from "./pixels";

export const HERO_SIZE = 16;

export interface HeroLook {
  /** 0 male, 1 female. */
  body: number;
  skin: number;
  hair: number;
  hairColor: number;
  eyes: number;
  beard: number;
  hat: number;
  outfit: number;
  color: number;
  trim: number;
  cape: number;
}

export type HeroDir = "front" | "back" | "right" | "left";
type View = "front" | "back" | "side";

export const SKINS: Array<[string, string]> = [
  ["#f6d2b0", "#d59c7c"],
  ["#ecba94", "#b97b62"],
  ["#d69a6e", "#a2684a"],
  ["#b07850", "#80523a"],
  ["#8a5a3c", "#603c2c"],
  ["#643f2e", "#442920"],
  ["#9dc46a", "#678c46"],
  ["#b9d4e6", "#8aa6c0"],
];
export const HAIR_COLORS = ["#2b2230", "#6b4232", "#9c4a2c", "#e9bf5f", "#ece8de", "#9a96a4", "#c8372f", "#3f7fd0", "#4f9a52", "#e47bb0", "#8a5cc4"];
export const EYE_COLORS = ["#7a4a2e", "#2f6fd0", "#2e8a4a", "#6a6a7a", "#c8801e", "#c0303a", "#8a46c0"];
/** Base, shadow and highlight for dyed cloth. */
export const CLOTH: Array<[string, string, string]> = [
  ["#3f7fd0", "#29477f", "#7fb7ee"],
  ["#c9363c", "#7d2036", "#f0705f"],
  ["#4e9a4a", "#2f6847", "#8fd06a"],
  ["#8a56c4", "#553180", "#bd8ee8"],
  ["#e0792f", "#9a4424", "#f7ae5a"],
  ["#2f9c98", "#1d5f6c", "#6fd3c4"],
  ["#453f5a", "#292538", "#6b6486"],
  ["#dcd6c8", "#a49cae", "#fbf6ea"],
  ["#d9a93c", "#9a6a24", "#f7d878"],
  ["#d9649c", "#8f3a6e", "#f29ec4"],
];

export const HAIR_STYLES = ["Bald", "Short", "Spiky", "Long", "Ponytail", "Mohawk", "Curls", "Braids", "Bob", "Twin buns"];
/** The style each body starts with when switching between them. */
export const TYPICAL_HAIR = [1, 3];
export const BODIES = ["Male", "Female"];
export const BEARDS = ["Clean", "Stubble", "Short beard", "Long beard", "Moustache"];
export const HATS = ["Bare head", "Knight helm", "Hood", "Wizard hat", "Horned helm", "Crown", "Bandana", "Ranger cap"];
export const OUTFITS = ["Plate", "Leather", "Robe", "Tunic"];
export const CAPES = ["No cape", "Short cape", "Long cape"];

const LIMITS: Record<keyof HeroLook, number> = {
  body: BODIES.length,
  skin: SKINS.length,
  hair: HAIR_STYLES.length,
  hairColor: HAIR_COLORS.length,
  eyes: EYE_COLORS.length,
  beard: BEARDS.length,
  hat: HATS.length,
  outfit: OUTFITS.length,
  color: CLOTH.length,
  trim: CLOTH.length,
  cape: CAPES.length,
};

export const DEFAULT_LOOK: HeroLook = { body: 0, skin: 1, hair: 1, hairColor: 1, eyes: 1, beard: 0, hat: 1, outfit: 0, color: 0, trim: 1, cape: 2 };

/** Accepts anything read from storage and returns a look that can be drawn. */
export function sanitizeLook(raw: unknown): HeroLook {
  const source = (raw ?? {}) as Partial<Record<keyof HeroLook, unknown>>;
  const look = { ...DEFAULT_LOOK };
  for (const key of Object.keys(look) as Array<keyof HeroLook>) {
    const value = source[key];
    if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value < LIMITS[key]) look[key] = value;
  }
  return look;
}

export function randomLook(): HeroLook {
  const look = { ...DEFAULT_LOOK };
  for (const key of Object.keys(look) as Array<keyof HeroLook>) look[key] = Math.floor(Math.random() * LIMITS[key]);
  // Natural skin and a bare face come up more often than not.
  if (Math.random() < 0.8) look.skin = Math.floor(Math.random() * 6);
  if (Math.random() < 0.6) look.beard = 0;
  return look;
}

/* ------------------------------------------------------------------ layers */

interface Layer {
  x: number;
  y: number;
  rows: string[];
}
const at = (x: number, y: number, rows: string[]): Layer => ({ x, y, rows });

const HEAD = ["..ssss..", ".ssssss.", "ssssssss", "ssssssss", "ssssssss", "sssssssS", ".sssssS."];
/** Brows, eyes and mouth for each body, drawn over rows 5 to 8. */
const FACE = [
  ["..H..H..", "..k..k..", "..e..e..", "...SS..."],
  ["........", ".kk..kk.", ".xe..ex.", "...xx..."],
];
const FACE_SIDE = [
  [".....HH.", ".....k..", ".....e..", "......S."],
  ["........", "....kk..", ".....ex.", "......x."],
];

const BEARD: Record<"front" | "side", string[][]> = {
  front: [
    ["........", "S......S", ".SS..SS."],
    ["h......H", "hh.hh.HH", ".hhhhHH."],
    ["h......H", "hh.hh.HH", ".hhhhHH.", "..hhHH..", "..hhHH..", "...hH..."],
    ["........", "...hh...", ".hh..hH."],
  ],
  side: [
    ["........", "...S....", "...SS.S."],
    ["..h.....", "..hh..hh", "..hhhhH."],
    ["..h.....", "..hh..hh", "..hhhhH.", "...hhhH.", "....hhH.", ".....H.."],
    ["........", "......hh", "....hh.."],
  ],
};

const HAIR: Record<View, Layer[]> = {
  front: [
    at(3, 2, ["..hjjhhh..", ".hjhhhhhH.", ".hhhhhhhH.", ".hh.hh.hH.", ".h......H."]),
    at(3, 1, [".h..h..h..", ".hhjhhhhH.", "hhjhhhhhhH", ".hhhhhhhH.", ".h.hh.h.H.", ".h......H."]),
    at(3, 2, ["..hjjhhh..", ".hjhhhhhH.", ".hhhhhhhH.", ".hhh..hhH.", "hh......HH", "hh......HH", "hh......HH", "hH......hH", ".h......H."]),
    at(3, 2, ["..hjjhhh...", ".hjhhhhhHt.", ".hhhhhhhHhh", ".hhh..hHHhh", ".h......HhH", ".h.......HH", ".........H."]),
    at(3, 1, ["....jh....", "....hhH...", "....jhH...", "....hhH...", "....hH...."]),
    at(3, 1, ["...hhhh...", ".hhjhhhhh.", "hhjhhhhhhH", "hhhhhhhhhH", "hhh.hh.hHH", "hh......HH", "hh......HH", ".h......H."]),
    at(3, 2, ["..hjjhhh..", ".hjhhhhhH.", ".hhhhhhhH.", ".hhh..hhH.", ".h......H.", "hH......hH", "Hh......Hh", "hH......hH", "Hh......Hh", ".t......t."]),
    at(3, 2, ["..hjjhhh..", ".hjhhhhhH.", "hhhhhhhhHH", "hhhhhhhhHH", "hh......HH", "hh......HH", ".hh....HH."]),
    at(3, 1, [".hh....hH.", ".hhhjhhhH.", ".hjhhhhhH.", ".hhhhhhhH.", ".hhh..hhH.", ".h......H."]),
  ],
  back: [
    at(3, 2, ["..hjjhhh..", ".hjhhhhhH.", ".hhhhhhhH.", ".hhhhhhhH.", ".hhhhhhHH.", ".hhhhhHHH.", "..hhhHHH.."]),
    at(3, 1, [".h..h..h..", ".hhjhhhhH.", "hhjhhhhhhH", ".hhhhhhhH.", ".hhhhhhHH.", ".hhhhhhHH.", ".hh.hh.HH."]),
    at(3, 2, ["..hjjhhh..", ".hjhhhhhH.", ".hhhhhhhH.", ".hhhhhhhH.", "hhhhhhhHHH", "hhhhhhhHHH", "hhhhhhhHHH", "hhhhhhHHHH", ".hhhhHHHH.", "..hh.HH..."]),
    at(3, 2, ["..hjjhhh..", ".hjhhhhhH.", ".hhhhhhhH.", ".hhhttHHH.", ".hhhhhHHH.", "...hhH....", "...hhH....", "...hhH....", "....H....."]),
    at(3, 1, ["....jh....", "....hhH...", "....jhH...", "....hhH...", "....hhH...", "....hhH...", "....hH...."]),
    at(3, 1, ["...hhhh...", ".hhjhhhhh.", "hhjhhhhhhH", "hhhhhhhhhH", "hhhhhhhhHH", "hhhhhhhhHH", "hhhhhhhHHH", ".hhhhHHHH."]),
    at(3, 2, ["..hjjhhh..", ".hjhhHhhH.", ".hhhhHhhH.", ".hhhhHhhH.", ".hhhhHhHH.", "..hH..hH..", "..Hh..Hh..", "..hH..hH..", "..tt..tt.."]),
    at(3, 2, ["..hjjhhh..", ".hjhhhhhH.", "hhhhhhhhHH", "hhhhhhhhHH", "hhhhhhhHHH", "hhhhhhHHHH", ".HHHHHHHH."]),
    at(3, 1, [".hh....hH.", ".hhhjhhhH.", ".hjhhhhhH.", ".hhhhhhhH.", ".hhhhhhHH.", ".hhhhhHHH.", "..hhHHHH.."]),
  ],
  side: [
    at(3, 2, ["..hjjhhh..", ".hjhhhhhh.", ".hhhhhhhh.", ".hhhhh..h.", ".hhh......", ".hhH......", "..H......."]),
    at(3, 1, [".h..h..h..", ".hhjhhhhh.", "hhjhhhhhhh", ".hhhhhhhh.", "hhhhhh..h.", ".hhh......", "hhhH......", "..H......."]),
    at(2, 2, ["...hjjhhh..", "..hjhhhhhh.", "..hhhhhhhh.", ".hhhhhh..h.", ".hhhh......", ".hhhh......", ".hhhH......", "hhhhH......", "hhHH.......", ".HH........"]),
    at(1, 2, ["....hjjhhh..", ".hhthhhhhhh.", "hhhthhhhhhh.", "hhH.hhhh..h.", "hH..hh......", "hH..hH......", "hH..........", ".H.........."]),
    at(3, 1, ["...hhjhhh.", "..hjhhhhh.", ".hhh......", ".hH.......", ".H........"]),
    at(3, 1, ["...hhhhh..", ".hhjhhhhh.", "hhjhhhhhhh", "hhhhhhhhhh", "hhhhhhh.hH", "hhhhh.....", "hhhhH.....", ".hHH......"]),
    at(3, 2, ["..hjjhhh..", ".hjhhhhhh.", ".hhhhhhhh.", ".hhhhh..h.", ".hhh......", "..hH......", "..Hh......", "..hH......", "..Hh......", "..tt......"]),
    at(3, 2, ["..hjjhhh..", ".hjhhhhhh.", "hhhhhhhhhh", "hhhhhhhhhh", "hhhhh.....", "hhhhH.....", ".hhHH....."]),
    at(3, 1, ["..hh......", ".hhhhhhh..", ".hjhhhhhh.", ".hhhhhhhh.", ".hhhhh..h.", ".hhh......", ".hhH......", "..H......."]),
  ],
};

const WIZARD = [".......cC.....", "......vcC.....", "....vvcccC....", "....ttttTT....", ".vcccccccccCC."];
const HORNS = ["w............w", "ww..mwwmmM..ww", ".wwmwmmmmmMww.", "...mwmmmmmM...", "...tttttttT..."];
const CROWN = ["g..gg..G", "ggwggggG", "grggrggG"];
const CAP = [".........tt.", "...vccccT...", "..vccccccC..", ".CCCCCCCCCC."];

const HAT: Record<View, Layer[]> = {
  front: [
    at(3, 1, ["....tT....", "..mwwmmM..", ".mwmmmmmM.", ".mwmmmmmM.", ".mmmmmmMM.", ".m......M.", ".m......M.", ".mm....MM."]),
    at(3, 1, ["...vccC...", "..vccccC..", ".vccccccC.", ".vccccccC.", ".cCCCCCCC.", "vc......CC", "vc......CC", ".cc....CC.", "..tttttT.."]),
    at(1, 0, WIZARD),
    at(1, 1, HORNS),
    at(4, 1, CROWN),
    at(3, 2, ["..vccccC..", ".vcccccCC.", ".cccccccCC", "..........", "..........."]),
    at(2, 1, CAP),
  ],
  back: [
    at(3, 1, ["....tT....", "..mwwmmM..", ".mwmmmmmM.", ".mwmmmmmM.", ".mmmmmmMM.", ".mmmmmmMM.", ".mmmmmMMM.", ".MMMMMMMM."]),
    at(3, 1, ["...vccC...", "..vccccC..", ".vccccccC.", ".vccccccC.", ".vcccccCC.", "vccccccCCC", "vcccccCCCC", ".cccccCCC.", "..tttttT.."]),
    at(1, 0, WIZARD),
    at(1, 1, HORNS),
    at(4, 1, CROWN),
    at(3, 2, ["..vccccC..", ".vcccccCC.", ".ccccccCC.", "....cC....", "...c..C..."]),
    at(2, 1, CAP),
  ],
  side: [
    at(3, 1, ["..ttt.....", ".ttmwmmM..", ".mwwmmmmM.", ".mwmmmmmM.", ".mmmmmmmM.", ".mmmm...M.", ".mmmm...M.", ".mmmm..MM."]),
    at(3, 1, ["..vccccc..", ".vccccccC.", "vcccccccC.", "vccccccCC.", "cccccCCCC.", "ccccC.....", "ccccC.....", ".cccC.....", "..ttttT..."]),
    at(1, 0, ["...cc.........", "...vccC.......", "....vcccCC....", "....ttttTT....", ".vcccccccccCC."]),
    at(2, 1, ["..........ww", "...mwwmmMww.", "..mwmmmmww..", "..mwmmmmmM..", "..tttttttT.."]),
    at(4, 1, CROWN),
    at(2, 2, ["...vccccC..", "..vcccccCC.", "..cccccccC.", ".CC........", "C.........."]),
    at(2, 1, [".tt..........", "..ttvcccC....", "...vcccccC...", "...CCCCCCCCC."]),
  ],
};

/** Headgear that covers hides the hair above this row. */
const HAIR_RIM = [0, 8, 99, 5, 5, 0, 5, 4];

/** Armor for each body: [male, female], then plate, leather, robe, tunic. */
const TORSO: Record<View, Layer[][]> = {
  front: [
    [
      at(5, 9, ["mwmmmM", "mccccM", "mcttCM", "llggll"]),
      at(5, 9, ["ltllTL", "lltTlL", "llllLL", "kkggkk"]),
      at(5, 9, ["vcttcC", "vcttcC", "ttggtT", "vcttcC", "vcttcC"]),
      at(5, 9, ["vcttcC", "vccccC", "llggll", "vccccC"]),
    ],
    [
      at(4, 9, [".mwmmmM.", "..cttC..", "..lggl..", ".vccccC.", ".m.cc.M."]),
      at(4, 9, [".ltllTL.", "..ltTL..", "..kggk..", ".vccccC."]),
      at(4, 9, [".vcttcC.", "..vttC..", "..tggT..", ".vcttcC.", "vccttcCC"]),
      at(4, 9, [".vcttcC.", "..vccC..", "..lggl..", ".vccccC."]),
    ],
  ],
  back: [
    [
      at(5, 9, ["mmmmmM", "mwmmMM", "mmMmMM", "llllll"]),
      at(5, 9, ["llllLL", "lttTTL", "llllLL", "kkkkkk"]),
      at(5, 9, ["vccccC", "vcccCC", "tttttT", "vccCcC", "vccCcC"]),
      at(5, 9, ["vccccC", "vcccCC", "llllll", "vcccCC"]),
    ],
    [
      at(4, 9, [".mmmmmM.", "..mmMM..", "..llll..", ".vccccC."]),
      at(4, 9, [".lllllL.", "..ltTL..", "..kkkk..", ".vccccC."]),
      at(4, 9, [".vccccC.", "..vcCC..", "..tttT..", ".vcccCC.", "vcccCcCC"]),
      at(4, 9, [".vccccC.", "..vcCC..", "..llll..", ".vccccC."]),
    ],
  ],
  side: [
    [
      at(6, 9, ["mwmmM", "mmmcM", "mmmcM", "lllgl"]),
      at(6, 9, ["ltllL", "lltlL", "lllLL", "kkkgk"]),
      at(6, 9, ["vcccC", "vccct", "tttgT", "vccct", "vccct"]),
      at(6, 9, ["vcccC", "vccCC", "lllgl", "vccCC"]),
    ],
    [
      at(5, 9, [".mwmmM", "..mcM.", "..lgl.", ".vcccC"]),
      at(5, 9, [".ltllL", "..ltL.", "..kgk.", ".vcccC"]),
      at(5, 9, [".vcccC", "..vct.", "..tgT.", ".vccct", "vcccct"]),
      at(5, 9, [".vcccC", "..vcC.", "..lgl.", ".vcccC"]),
    ],
  ],
};

/** Left and right arm, shoulder to hand, for each body and outfit. Men are broader. */
const ARMS: Array<Array<[string[], string[]]>> = [
  [
    [["wm", "mm", ".c", ".s"], ["mM", "MM", "C.", "s."]],
    [["ll", "cc", ".l", ".s"], ["lL", "cC", "L.", "s."]],
    [["cv", "cc", ".c", ".s"], ["cC", "cC", "C.", "s."]],
    [["vc", "cc", ".s", ".s"], ["cC", "CC", "s.", "s."]],
  ],
  [
    [[".m", ".M", ".s"], ["M.", "M.", "s."]],
    [[".l", ".c", ".s"], ["L.", "C.", "s."]],
    [[".c", ".c", ".s"], ["C.", "C.", "s."]],
    [[".c", ".s", ".s"], ["C.", "s.", "s."]],
  ],
];

const CAPE: Record<View, Layer[]> = {
  front: [at(3, 10, ["tttttttttT", ".ttttttTT."]), at(3, 10, ["tttttttttT", "tttttttTTT", "tttttttTTT", ".tTtttTtT."])],
  back: [at(4, 9, ["tttttttT", "tttTttTT", ".tTttTT."]), at(4, 9, ["tttttttT", "tttTttTT", "tttTttTT", "ttTtttTT", ".tTttTT."])],
  side: [at(3, 9, ["..ttt", ".tttT", ".tTT."]), at(3, 9, ["..ttt", "..ttT", ".tttT", ".ttTT", "tTTT."])],
};

/* -------------------------------------------------------------- assembly */

function palette(look: HeroLook): Record<string, string> {
  const [s, S] = SKINS[look.skin];
  const hair = HAIR_COLORS[look.hairColor];
  const [c, C, v] = CLOTH[look.color];
  const [t, T] = CLOTH[look.trim];
  return {
    s, S, c, C, v, t, T,
    x: mix(s, "#e0485a", 0.42),
    h: hair,
    H: mix(hair, INK, 0.35),
    j: mix(hair, "#ffffff", 0.35),
    e: EYE_COLORS[look.eyes],
    m: "#c8c4bd",
    M: "#83808f",
    w: "#f4ecd8",
    l: "#8a5638",
    L: "#5a3630",
    p: "#4b3c55",
    P: "#352b42",
    b: "#6a4332",
    B: "#3f2a2a",
    g: "#f5cb5c",
    G: "#b3762c",
    k: INK,
    r: "#cf3b40",
  };
}

/** `step` is the walk frame, or null when standing; `breath` dips the head. */
function compose(look: HeroLook, view: View, step: number | null, breath: number) {
  const px = new Pixels(HERO_SIZE, HERO_SIZE);
  const colors = palette(look);
  const draw = (rows: string[], x: number, y: number) => px.stamp(rows, x, y, colors);
  const place = (layer: Layer, dx = 0, dy = 0) => draw(layer.rows, layer.x + dx, layer.y + dy);
  const sway = step === null ? 0 : [1, 0, -1, 0][step];
  const side = view === "side";
  const female = look.body === 1;

  const cape = () => {
    if (!look.cape) return;
    const { x, y, rows } = CAPE[view][look.cape - 1];
    // Only the hem swings; the shoulders stay put.
    rows.forEach((row, i) => draw([row], x + (i >= rows.length - 2 ? (side ? -Math.abs(sway) : sway) : 0), y + i));
  };
  if (view !== "back") cape();

  const leg = female ? "s" : "p";
  if (side) {
    const spread = Math.abs(sway) * 2;
    const swap = sway < 0;
    draw([(swap ? leg : female ? "S" : "P").repeat(2), swap ? "bb" : "BB"], 7 - spread + (step === null ? -1 : 0), 13);
    draw([(swap ? (female ? "S" : "P") : leg).repeat(2), swap ? "BB" : "bb"], 7 + spread + (step === null ? 1 : 0), 13);
  } else {
    // The lifted foot simply loses a row of leg.
    const foot = (x: number, lifted: boolean) => draw(lifted ? ["bB"] : [leg.repeat(2), "bB"], x, 13);
    foot(female ? 6 : 5, step === 0);
    foot(female ? 8 : 9, step === 2);
  }

  place(TORSO[view][look.body][look.outfit]);
  const [left, right] = ARMS[look.body][look.outfit];
  if (side) draw(left, 6 + sway + (female ? 1 : 0), 9);
  else {
    draw(left, 3, 9 - (sway > 0 ? 1 : 0));
    draw(right, 11, 9 - (sway < 0 ? 1 : 0));
  }
  if (view === "back") cape();

  draw(HEAD, 4, 2 + breath);
  if (view === "front") draw(FACE[look.body], 4, 5 + breath);
  if (side) draw(FACE_SIDE[look.body], 4, 5 + breath);
  const beard = view !== "back" && look.beard && !female ? BEARD[side ? "side" : "front"][look.beard - 1] : null;
  // A long beard falls over armor, so it goes on after any headgear.
  if (beard && look.beard !== 3) draw(beard, 4, 6 + breath);
  if (look.hair) {
    const hair = HAIR[view][look.hair - 1];
    hair.rows.forEach((row, i) => {
      if (hair.y + i >= HAIR_RIM[look.hat]) draw([row], hair.x, hair.y + i + breath);
    });
  }
  if (look.hat) place(HAT[view][look.hat - 1], 0, breath);
  if (beard && look.beard === 3) draw(beard, 4, 6 + breath);
  return px.outline().canvas();
}

export interface HeroSprites {
  idle: Record<HeroDir, HTMLCanvasElement[]>;
  walk: Record<HeroDir, HTMLCanvasElement[]>;
}

const cache = new Map<string, HeroSprites>();

export function heroSprites(look: HeroLook): HeroSprites {
  const key = Object.values(look).join(",");
  let set = cache.get(key);
  if (set) return set;
  const stand = (view: View) => [compose(look, view, null, 0), compose(look, view, null, 1)];
  const stroll = (view: View) => [0, 1, 2, 3].map((s) => compose(look, view, s, 0));
  const idleRight = stand("side");
  const walkRight = stroll("side");
  set = {
    idle: { front: stand("front"), back: stand("back"), right: idleRight, left: idleRight.map(flipped) },
    walk: { front: stroll("front"), back: stroll("back"), right: walkRight, left: walkRight.map(flipped) },
  };
  // Trying on outfits creates many sets; keep the cache from growing forever.
  if (cache.size > 60) cache.clear();
  cache.set(key, set);
  return set;
}
