/** Draws the hero together with whatever they are holding, in the game and in the creator. */

import type { WeaponId } from "../game/weapons";
import { heroSprites, type HeroDir, type HeroLook } from "./hero";
import { silhouette } from "./pixels";
import { bowSprite, weaponSprite, type Turned } from "./weapons";

export interface Swing {
  /** Progress through the attack, 0 to 1. */
  p: number;
  angle: number;
  side: 1 | -1;
  style: "sweep" | "thrust" | "cast";
  arc: number;
  reach: number;
}

export interface Figure {
  dir: HeroDir;
  /** Walk-cycle frame, or null when standing. */
  walk: number | null;
  breath: number;
  weapon: WeaponId;
  level: number;
  aim: number;
  swing: Swing | null;
  /** Bow draw from 0 to 1, or -1 when not drawing. */
  draw: number;
  flash?: boolean;
  alpha?: number;
}

const UP = -Math.PI / 2;
const EIGHTH = Math.PI / 4;

/** How each weapon hangs when nobody is using it; clean angles keep it crisp. */
const CARRY: Record<WeaponId, Record<HeroDir, number>> = {
  sword: { front: EIGHTH * 3, back: EIGHTH, right: EIGHTH, left: EIGHTH * 3 },
  axe: { front: -EIGHTH * 3, back: -EIGHTH, right: -EIGHTH * 3, left: -EIGHTH },
  spear: { front: UP, back: UP, right: UP, left: UP },
  staff: { front: UP, back: UP, right: UP, left: UP },
  daggers: { front: EIGHTH * 2, back: EIGHTH * 2, right: EIGHTH, left: EIGHTH * 3 },
  bow: { front: Math.PI, back: 0, right: 0, left: Math.PI },
};

/** `x, y` is the hero's position on the floor; the sprite's feet sit just below it. */
export function drawFigure(ctx: CanvasRenderingContext2D, x: number, y: number, look: HeroLook, f: Figure) {
  const set = heroSprites(look);
  const frame = f.walk === null ? set.idle[f.dir][f.breath & 1] : set.walk[f.dir][f.walk & 3];
  // Alternate steps rise by a pixel, so the walk has some bounce.
  const bob = f.walk !== null && f.walk % 2 ? 1 : 0;
  const pointing = f.swing ? f.swing.angle : f.draw >= 0 ? f.aim : null;
  const behind = pointing === null ? f.dir === "back" : Math.sin(pointing) < -0.35;
  if (behind) drawHeld(ctx, x, y, f);
  ctx.globalAlpha = f.alpha ?? 1;
  ctx.drawImage(f.flash ? silhouette(frame, "#fff6e0") : frame, Math.round(x) - 8, Math.round(y) - 10 - bob);
  ctx.globalAlpha = 1;
  if (!behind) drawHeld(ctx, x, y, f);
}

function drawHeld(ctx: CanvasRenderingContext2D, x: number, y: number, f: Figure) {
  const put = (s: Turned, px: number, py: number) => ctx.drawImage(s.image, Math.round(px) - s.r, Math.round(py) - s.r);
  const { weapon, level, swing } = f;
  // Attacks pivot around the chest.
  const out = (angle: number, distance: number) => [x + Math.cos(angle) * distance, y - 1 + Math.sin(angle) * distance] as const;

  if (f.draw >= 0) {
    put(bowSprite(level, f.aim, f.draw, true), ...out(f.aim, 8));
    return;
  }
  if (swing) {
    if (swing.style === "thrust") {
      const lunge = Math.sin(Math.min(1, swing.p * 1.25) * Math.PI) * (swing.reach - 18);
      put(weaponSprite("spear", level, swing.angle), ...out(swing.angle, 3 + lunge));
    } else if (swing.style === "cast") {
      put(weaponSprite("staff", level, swing.angle), ...out(swing.angle, 2 + Math.sin(swing.p * Math.PI) * 4));
    } else {
      const eased = 1 - (1 - swing.p) ** 2;
      const turn = (-swing.arc + swing.arc * 2 * eased) * swing.side;
      if (weapon === "daggers") {
        put(weaponSprite("daggers", level, swing.angle + turn), ...out(swing.angle + turn, 6));
        put(weaponSprite("daggers", level, swing.angle - turn * 0.5), ...out(swing.angle - turn * 0.5, 5));
      } else {
        put(weaponSprite(weapon === "axe" ? "axe" : "sword", level, swing.angle + turn), ...out(swing.angle + turn, 5));
      }
    }
    return;
  }

  const hx = x + { front: -5, back: 5, right: 2, left: -2 }[f.dir];
  const hy = y + 1 - (f.walk !== null && f.walk % 2 ? 1 : 0);
  const angle = CARRY[weapon][f.dir];
  if (weapon === "bow") {
    // Held well out to the side, so it does not cover the hero.
    put(bowSprite(level, angle, 0, false), hx + (hx < x ? -2 : 2), hy);
    return;
  }
  put(weaponSprite(weapon, level, angle), hx, hy);
  // A second knife in the other hand.
  if (weapon === "daggers" && (f.dir === "front" || f.dir === "back")) {
    put(weaponSprite("daggers", level, Math.PI - angle), x - (hx - x), hy);
  }
}
