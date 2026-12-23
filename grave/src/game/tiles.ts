import { TILE, isBossFloor, themeFor, type DungeonTheme } from "./config";
import { FLOOR, makeRng, type Dungeon } from "./dungeon";

/** Paints a whole floor once, so each frame only has to copy the visible part. */
export function paintDungeon(dungeon: Dungeon, floor: number, seed: number): HTMLCanvasElement {
  const { w, h, tiles } = dungeon;
  const theme = themeFor(floor);
  const rng = makeRng(seed ^ 0x9e3779b9);
  const canvas = document.createElement("canvas");
  canvas.width = w * TILE;
  canvas.height = h * TILE;
  const ctx = canvas.getContext("2d")!;
  const isFloor = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] === FLOOR;

  ctx.fillStyle = theme.wallTop;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x * TILE;
      const py = y * TILE;
      if (isFloor(x, y)) paintFloor(ctx, theme, px, py, x, y, rng);
      else if (isFloor(x, y + 1)) paintFace(ctx, theme, px, py, rng);
      else paintTop(ctx, theme, px, py, rng);
    }
  }

  // Edges and contact shadows go on last, over the finished ground.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x * TILE;
      const py = y * TILE;
      if (isFloor(x, y)) {
        if (!isFloor(x, y - 1)) {
          ctx.fillStyle = "rgba(6,4,12,0.42)";
          ctx.fillRect(px, py, TILE, 3);
          ctx.fillStyle = "rgba(6,4,12,0.2)";
          ctx.fillRect(px, py + 3, TILE, 3);
        }
        if (!isFloor(x - 1, y)) {
          ctx.fillStyle = "rgba(6,4,12,0.26)";
          ctx.fillRect(px, py, 2, TILE);
        }
        continue;
      }
      ctx.fillStyle = theme.wallRim;
      const face = isFloor(x, y + 1);
      const depth = face ? 4 : TILE;
      if (isFloor(x, y - 1)) ctx.fillRect(px, py, TILE, 1);
      if (isFloor(x - 1, y)) ctx.fillRect(px, py, 1, depth);
      if (isFloor(x + 1, y)) ctx.fillRect(px + TILE - 1, py, 1, depth);
      if (face && isFloor(x, y - 1)) {
        // Free-standing pillar: give it a proper capstone.
        ctx.fillStyle = theme.brickDark;
        ctx.fillRect(px, py, TILE, 6);
        ctx.fillStyle = theme.brickLight;
        ctx.fillRect(px + 1, py, TILE - 2, 5);
        ctx.fillStyle = theme.brick;
        ctx.fillRect(px + 3, py + 2, TILE - 6, 2);
      }
    }
  }

  paintDetails(ctx, dungeon, theme, floor, rng, isFloor);
  return canvas;
}

function paintFloor(ctx: CanvasRenderingContext2D, t: DungeonTheme, px: number, py: number, x: number, y: number, rng: () => number) {
  ctx.fillStyle = (x + y) % 2 ? t.floor : t.floorAlt;
  ctx.fillRect(px, py, TILE, TILE);
  // Mortar lines; some slabs are split in two so the grid is not obvious.
  ctx.fillStyle = t.floorDark;
  ctx.fillRect(px, py + 15, TILE, 1);
  ctx.fillRect(px + 15, py, 1, TILE);
  const roll = rng();
  if (roll < 0.16) ctx.fillRect(px, py + 7, 15, 1);
  else if (roll < 0.28) ctx.fillRect(px + 7, py, 1, 15);
  ctx.fillStyle = t.floorLight;
  ctx.fillRect(px, py, 15, 1);
  if (rng() < 0.5) ctx.fillRect(px + 1 + Math.floor(rng() * 12), py + 2 + Math.floor(rng() * 11), 2, 1);
  if (rng() < 0.2) {
    // A crack that wanders down across the slab.
    ctx.fillStyle = t.floorDark;
    let cx = px + 3 + Math.floor(rng() * 9);
    const from = Math.floor(rng() * 5);
    for (let i = from; i < from + 6; i++) {
      ctx.fillRect(cx, py + i + 2, 1, 1);
      if (rng() < 0.55) cx += rng() < 0.5 ? -1 : 1;
    }
  }
}

function paintFace(ctx: CanvasRenderingContext2D, t: DungeonTheme, px: number, py: number, rng: () => number) {
  ctx.fillStyle = t.wallTop;
  ctx.fillRect(px, py, TILE, 4);
  ctx.fillStyle = t.wallRim;
  ctx.fillRect(px, py + 3, TILE, 1);
  ctx.fillStyle = t.brickDark;
  ctx.fillRect(px, py + 4, TILE, 12);
  for (let row = 0; row < 3; row++) {
    const by = py + 4 + row * 4;
    const shift = row % 2 ? -4 : 0;
    for (let bx = shift; bx < TILE; bx += 8) {
      const x0 = Math.max(0, bx);
      const x1 = Math.min(TILE, bx + 7);
      if (x1 <= x0) continue;
      ctx.fillStyle = t.brick;
      ctx.fillRect(px + x0, by, x1 - x0, 3);
      if (rng() < 0.75) {
        ctx.fillStyle = t.brickLight;
        ctx.fillRect(px + x0, by, x1 - x0, 1);
      }
    }
  }
}

function paintTop(ctx: CanvasRenderingContext2D, t: DungeonTheme, px: number, py: number, rng: () => number) {
  if (rng() > 0.35) return;
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = t.brickDark;
  ctx.fillRect(px + Math.floor(rng() * 12), py + Math.floor(rng() * 13), 3, 1);
  ctx.globalAlpha = 1;
}

function paintDetails(
  ctx: CanvasRenderingContext2D,
  dungeon: Dungeon,
  t: DungeonTheme,
  floor: number,
  rng: () => number,
  isFloor: (x: number, y: number) => boolean,
) {
  const { w, h } = dungeon;
  const blob = (cx: number, cy: number, rx: number, ry: number, color: string, rough: number) => {
    ctx.fillStyle = color;
    for (let y = -ry; y <= ry; y++) {
      for (let x = -rx; x <= rx; x++) {
        const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
        if (d > 1 || (d > 0.55 && rng() < rough)) continue;
        // Stay on the ground; never spill over a wall.
        if (isFloor(Math.floor((cx + x) / TILE), Math.floor((cy + y) / TILE))) ctx.fillRect(cx + x, cy + y, 1, 1);
      }
    }
  };

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const px = x * TILE;
      const py = y * TILE;
      if (isFloor(x, y)) {
        const byWall = !isFloor(x, y - 1) || !isFloor(x - 1, y) || !isFloor(x + 1, y);
        const cx = px + Math.floor(rng() * 16);
        const cy = py + 3 + Math.floor(rng() * 12);
        const roll = rng();
        if (t.variant === 0 && roll < (byWall ? 0.3 : 0.05)) {
          blob(cx, cy, 6, 4, t.accentDark, 0.6);
          blob(cx - 1, cy - 1, 3, 2, t.accent, 0.6);
        } else if (t.variant === 1 && roll < 0.05) {
          blob(cx, cy, 9, 5, "#2b5468", 0.2);
          blob(cx - 2, cy - 1, 5, 2, "#3f7f90", 0.5);
        } else if (t.variant === 2 && roll < 0.06) {
          // Glowing fissures.
          let fx = cx;
          for (let i = 0; i < 9; i++) {
            if (isFloor(Math.floor(fx / TILE), Math.floor((cy + i) / TILE))) {
              ctx.fillStyle = t.accentDark;
              ctx.fillRect(fx - 1, cy + i, 3, 1);
              ctx.fillStyle = i % 3 ? t.accent : "#f5cb5c";
              ctx.fillRect(fx, cy + i, 1, 1);
            }
            fx += Math.floor(rng() * 3) - 1;
          }
        } else if (t.variant === 4 && roll < (byWall ? 0.24 : 0.06)) {
          // Sand has drifted in.
          blob(cx, cy, 8, 4, "#a98d5c", 0.5);
          blob(cx - 1, cy - 1, 5, 2, "#c9ac74", 0.6);
        } else if (t.variant === 5 && roll < 0.09) {
          blob(cx, cy, 9, 5, "#8fc4d4", 0.25);
          blob(cx - 2, cy - 1, 5, 2, "#c9f3f5", 0.5);
        } else if (t.variant === 3 && roll < 0.05) {
          blob(cx, cy, 5, 3, t.floorLight, 0.7);
        } else if (roll > 0.985) {
          // Old bones: a skull and one long bone beside it.
          const art = [".www....", "wwwww..b", "wkwkw.bb", "wwwww.b.", ".w.w.bb.", "......b."];
          const mirror = rng() < 0.5;
          art.forEach((row, oy) => {
            for (let ox = 0; ox < row.length; ox++) {
              const ch = row[mirror ? row.length - 1 - ox : ox];
              if (ch === ".") continue;
              ctx.fillStyle = ch === "k" ? "#15111d" : ch === "w" ? "#c8c4bd" : "#8c8a96";
              ctx.fillRect(px + 4 + ox, py + 5 + oy, 1, 1);
            }
          });
        }
      } else if (isFloor(x, y + 1)) {
        const roll = rng();
        if (t.variant === 0 && roll < 0.35) {
          // Moss hanging off the ledge.
          for (let i = 0; i < 9; i++) {
            const len = 1 + Math.floor(rng() * 5);
            ctx.fillStyle = i % 3 ? t.accentDark : t.accent;
            ctx.fillRect(px + 2 + i, py + 3, 1, len);
          }
        } else if (t.variant === 1 && roll < 0.2) {
          ctx.fillStyle = t.accentDark;
          ctx.fillRect(px + 4 + Math.floor(rng() * 7), py + 5, 1, 11);
        } else if (t.variant === 4 && roll < 0.3 && !dungeon.torches.some((o) => o.x === x && o.y === y)) {
          // A row of carved signs.
          ctx.fillStyle = t.brickDark;
          const signs = [[[1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [1, 3]], [[0, 0], [1, 0], [2, 0], [0, 2], [1, 1], [2, 2]], [[0, 3], [1, 2], [2, 1], [1, 0], [2, 3]]];
          for (let i = 0; i < 3; i++) for (const [sx, sy] of signs[Math.floor(rng() * 3)]) ctx.fillRect(px + 2 + i * 5 + sx, py + 7 + sy, 1, 1);
        } else if (t.variant === 5 && roll < 0.4) {
          // Icicles.
          for (let i = 0; i < 6; i++) {
            const len = 2 + Math.floor(rng() * 5);
            ctx.fillStyle = i % 2 ? t.accent : t.accentDark;
            ctx.fillRect(px + 1 + i * 2 + Math.floor(rng() * 2), py + 4, 1, len);
          }
        } else if (t.variant === 3 && roll < 0.16 && !dungeon.torches.some((o) => o.x === x && o.y === y)) {
          // Funeral banner.
          ctx.fillStyle = "#3b2458";
          ctx.fillRect(px + 4, py + 4, 8, 11);
          ctx.fillStyle = "#6a3f8f";
          ctx.fillRect(px + 5, py + 4, 6, 9);
          ctx.fillStyle = t.accent;
          ctx.fillRect(px + 7, py + 6, 2, 4);
          ctx.fillRect(px + 6, py + 7, 4, 1);
          ctx.clearRect(px + 7, py + 14, 2, 1);
        }
      }
    }
  }

  if (isBossFloor(floor)) {
    // A worn seal marks the middle of the arena.
    const room = dungeon.exit;
    const cx = room.cx * TILE + 8;
    const cy = room.cy * TILE + 8;
    for (const [r, color] of [[38, t.accentDark], [34, t.accentDark], [14, t.accentDark]] as const) {
      ctx.fillStyle = color;
      for (let a = 0; a < 360; a += 1) {
        if (rng() < 0.18) continue;
        const rad = (a * Math.PI) / 180;
        ctx.fillRect(Math.round(cx + Math.cos(rad) * r), Math.round(cy + Math.sin(rad) * r * 0.8), 1, 1);
      }
    }
    for (let i = 0; i < 8; i++) {
      const rad = (i / 8) * Math.PI * 2;
      ctx.fillStyle = t.accent;
      ctx.fillRect(Math.round(cx + Math.cos(rad) * 36) - 1, Math.round(cy + Math.sin(rad) * 36 * 0.8) - 1, 2, 2);
    }
  }
}
