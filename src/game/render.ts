import { drawFigure } from "../art/figure";
import { DEFAULT_LOOK, heroSprites, type HeroLook } from "../art/hero";
import { shadow, sprite } from "../art/items";
import { monsterArt } from "../art/monsters";
import { flipped, silhouette } from "../art/pixels";
import { weaponSprite, weaponTint } from "../art/weapons";
import { MONSTERS, TILE, themeFor, type MonsterKind } from "./config";
import { FLOOR } from "./dungeon";
import { paintDungeon } from "./tiles";
import { BOW_FULL } from "./weapons";
import { CORPSE_TIME, type Monster, type World } from "./world";

/** 3x5 bitmap glyphs for in-world numbers and short words. */
const GLYPHS: Record<string, string> = {
  "0": "111101101101111", "1": "010110010010111", "2": "111001111100111", "3": "111001011001111",
  "4": "101101111001001", "5": "111100111001111", "6": "111100111101111", "7": "111001010010010",
  "8": "111101111101111", "9": "111101111001111", "+": "000010111010000", "!": "010010010000010",
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110",
  E: "111100110100111", F: "111100110100100", G: "011100101101011", H: "101101111101101",
  I: "111010010010111", J: "001001001101010", K: "101101110101101", L: "100100100100111",
  M: "101111111101101", N: "110101101101101", O: "010101101101010", P: "110101110100100",
  Q: "010101101011001", R: "110101110101101", S: "011100010001110", T: "111010010010010",
  U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101",
  Y: "101101010010010", Z: "111001010100111",
};

/** Monsters that are drawn differently on their two sides turn to face the hero. */
const TURNS_TO_FACE: MonsterKind[] = ["skeleton", "cultist", "gullet", "abbot", "hollowking"];

const sprayCache = new WeakMap<HTMLCanvasElement, Array<[number, number, string, number]>>();

/** Every opaque pixel of a sprite, so it can be scattered when its owner dies. */
function pixelsOf(src: HTMLCanvasElement) {
  let out = sprayCache.get(src);
  if (!out) {
    out = [];
    const { data } = src.getContext("2d")!.getImageData(0, 0, src.width, src.height);
    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) continue;
      const x = (i / 4) % src.width;
      const y = Math.floor(i / 4 / src.width);
      out.push([x, y, `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`, Math.random()]);
    }
    sprayCache.set(src, out);
  }
  return out;
}

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private light: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private map: HTMLCanvasElement | null = null;
  private mapWorld: World | null = null;
  private camX = 0;
  private camY = 0;
  vw = 320;
  vh = 200;
  scale = 4;
  /** Lifts the view so thumbs on a portrait phone do not cover the hero. */
  lift = 0;
  calm = false;
  /** On the title screen the room is framed beside the menu, and the guide arrow is hidden. */
  titled = false;
  look: HeroLook = DEFAULT_LOOK;
  nameplate = "";

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d")!;
    this.light = document.createElement("canvas");
    this.lightCtx = this.light.getContext("2d")!;
  }

  /** `ratio` is how many device pixels each CSS pixel of the stage covers. */
  resize(width: number, height: number, ratio: number, touch: boolean) {
    // Aim for about 300 by 165 art pixels, snapped to whole device pixels so they stay square.
    const wanted = Math.min(width / 300, height / 165);
    this.scale = Math.max(2, Math.round(wanted * ratio)) / ratio;
    // Hidden frames can report no size at all; a canvas must have at least one pixel.
    this.vw = Math.max(1, Math.ceil(width / this.scale));
    this.vh = Math.max(1, Math.ceil(height / this.scale));
    this.lift = touch ? 6 : 0;
    this.canvas.width = this.vw;
    this.canvas.height = this.vh;
    this.canvas.style.width = `${this.vw * this.scale}px`;
    this.canvas.style.height = `${this.vh * this.scale}px`;
    this.light.width = this.vw;
    this.light.height = this.vh;
    this.ctx.imageSmoothingEnabled = false;
  }

  /** Converts a point on the stage into an offset from the hero, for mouse aiming. */
  aimFrom(world: World, x: number, y: number) {
    return { x: x / this.scale + this.camX - world.hero.x, y: y / this.scale + this.camY - world.hero.y + 1 };
  }

  private follow(world: World, dt: number) {
    const { hero } = world;
    // Not clamped to the map: rock beyond the edge looks the same as unexplored rock.
    const tx = hero.x + hero.faceX * 12 - this.vw * (this.titled ? 0.72 : 0.5);
    const ty = hero.y + hero.faceY * 10 - this.vh * 0.5 + (this.titled ? 0 : this.lift);
    const k = this.mapWorld === world ? 1 - Math.exp(-7 * dt) : 1;
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
  }

  draw(world: World, dt: number) {
    this.follow(world, dt);
    if (this.mapWorld !== world) {
      this.map = paintDungeon(world.dungeon, world.floor, world.seed);
      this.mapWorld = world;
    }
    const { ctx, vw, vh } = this;
    const theme = themeFor(world.floor);
    const { gloom } = themeFor(world.floor);
    const jolt = this.calm ? 0 : world.shake;
    const cx = Math.round(this.camX + (Math.random() - 0.5) * jolt);
    const cy = Math.round(this.camY + (Math.random() - 0.5) * jolt);

    ctx.fillStyle = theme.wallTop;
    ctx.fillRect(0, 0, vw, vh);
    // Blit just the visible slice of a large map, not the whole thing.
    {
      const mx = Math.max(0, cx);
      const my = Math.max(0, cy);
      const mw = Math.min(this.map!.width, cx + vw) - mx;
      const mh = Math.min(this.map!.height, cy + vh) - my;
      if (mw > 0 && mh > 0) ctx.drawImage(this.map!, mx, my, mw, mh, mx - cx, my - cy, mw, mh);
    }

    ctx.save();
    ctx.translate(-cx, -cy);
    this.drawGround(world);
    this.drawFields(world);
    this.drawGlow(world);
    this.drawActors(world);
    this.drawShots(world);
    for (const p of world.particles) {
      ctx.globalAlpha = Math.min(1, (p.life / p.max) * 1.6);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // A dithered mask hides unexplored ground; light is cut out of it afterwards.
    this.drawFog(world, cx, cy, gloom);
    this.drawLight(world, cx, cy);

    ctx.save();
    ctx.translate(-cx, -cy);
    this.drawWarnings(world);
    this.drawFx(world);
    this.drawMarks(world);
    if (this.titled && this.nameplate) this.text(this.nameplate.toUpperCase(), world.hero.x, world.hero.y + 9, "#f5cb5c");
    const { rack } = world.dungeon;
    const rackX = rack.x * TILE + 8;
    const rackY = rack.y * TILE + 8;
    if (!this.titled && world.hero.cls === "wanderer" && Math.hypot(world.hero.x - rackX, world.hero.y - rackY) < 56) {
      this.text("WEAPONS", rackX, rackY - 26 + (this.calm ? 0 : Math.round(Math.sin(world.time * 4))), "#84dbe2");
    }
    for (const t of world.texts) {
      ctx.globalAlpha = t.t > 0.55 ? (0.8 - t.t) / 0.25 : 1;
      this.text(t.text, t.x, t.y - t.t * 16, t.color, t.big ? 2 : 1);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    if (!this.titled) this.drawPointer(world, cx, cy);
  }

  text(text: string, x: number, y: number, color: string, size = 1) {
    const { ctx } = this;
    const width = (text.length * 4 - 1) * size;
    const x0 = Math.round(x - width / 2);
    const y0 = Math.round(y);
    // Outline first, then the glyph, so numbers stay legible over anything.
    for (const pass of [0, 1]) {
      ctx.fillStyle = pass ? color : "#15111d";
      for (let i = 0; i < text.length; i++) {
        const glyph = GLYPHS[text[i]];
        if (!glyph) continue;
        for (let p = 0; p < 15; p++) {
          if (glyph[p] !== "1") continue;
          const gx = x0 + (i * 4 + (p % 3)) * size;
          const gy = y0 + Math.floor(p / 3) * size;
          if (pass) ctx.fillRect(gx, gy, size, size);
          else ctx.fillRect(gx - 1, gy - 1, size + 2, size + 2);
        }
      }
    }
  }

  /* -------------------------------------------------------------- ground */

  private drawGround(world: World) {
    const { ctx } = this;
    const theme = themeFor(world.floor);

    for (const s of world.dungeon.spikes) {
      const x = s.x * TILE;
      const y = s.y * TILE;
      ctx.fillStyle = "#15111d";
      ctx.fillRect(x + 1, y + 1, 14, 14);
      ctx.fillStyle = theme.floorDark;
      ctx.fillRect(x + 2, y + 2, 12, 12);
      const cycle = (world.time + s.phase) % 3;
      const up = cycle > 1.9;
      const soon = cycle > 1.45;
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 3; i++) {
          const sx = x + 3 + i * 4;
          const sy = y + 4 + j * 4;
          ctx.fillStyle = "#15111d";
          ctx.fillRect(sx, sy, 2, 2);
          if (up) {
            ctx.fillStyle = "#8c8a96";
            ctx.fillRect(sx, sy - 3, 2, 4);
            ctx.fillStyle = "#f4ecd8";
            ctx.fillRect(sx, sy - 4, 1, 3);
          } else if (soon) {
            ctx.fillStyle = "#c8c4bd";
            ctx.fillRect(sx, sy, 1, 1);
          }
        }
      }
    }

    if (!world.boss || world.stairsOpen) this.drawStairs(world);

    for (const w of world.waves) {
      const k = Math.min(1, w.t / 0.28);
      const r = w.r * (0.4 + k * 0.6);
      if (w.color) {
        ctx.globalAlpha = (1 - k) * 0.3;
        this.disc(w.x, w.y, r, w.color, 0.8);
      }
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = w.color ?? "#f4ecd8";
      const dots = Math.round(r * 4);
      for (let i = 0; i < dots; i++) {
        const a = (i / dots) * Math.PI * 2;
        ctx.fillRect(Math.round(w.x + Math.cos(a) * r), Math.round(w.y + Math.sin(a) * r * 0.8), 2, 1);
      }
      ctx.globalAlpha = 1;
    }

    for (const z of world.zones) {
      if (z.kind === "warn") continue;
      const fade = Math.min(1, (z.dur - z.t) * 3);
      ctx.globalAlpha = fade * 0.55;
      this.disc(z.x, z.y, z.r, "#7d2036", 0.6);
      ctx.globalAlpha = fade;
      for (let i = 0; i < 5; i++) {
        const seed = Math.sin(i * 12.9 + z.x) * 43758;
        const fx = z.x + ((seed - Math.floor(seed)) * 2 - 1) * z.r * 0.7;
        const rise = (z.t * 1.6 + i * 0.21) % 0.6;
        const fy = z.y + Math.sin(i * 4.1 + z.y) * z.r * 0.35 - rise * 12;
        const cool = z.kind === "wake";
        ctx.fillStyle = rise < 0.2 ? "#ffe37d" : rise < 0.4 ? (cool ? "#f5cb5c" : "#e8803a") : "#cf3b40";
        ctx.fillRect(Math.round(fx), Math.round(fy), 2, rise < 0.3 ? 3 : 2);
      }
      ctx.globalAlpha = 1;
    }

    for (const p of world.pickups) {
      const item = sprite(p.kind);
      const bob = Math.round(Math.sin(p.t * 5) * 1.2);
      ctx.drawImage(shadow(6), Math.round(p.x) - 3, Math.round(p.y) + 3);
      ctx.drawImage(item, Math.round(p.x - item.width / 2), Math.round(p.y - item.height / 2) + bob - 1);
    }

    for (const t of world.dungeon.torches) {
      const x = t.x * TILE + 8;
      const y = t.y * TILE + 8;
      ctx.fillStyle = "#15111d";
      ctx.fillRect(x - 2, y + 1, 4, 5);
      ctx.fillStyle = "#8a5638";
      ctx.fillRect(x - 1, y + 1, 2, 4);
      const f = Math.floor(world.time * 9 + t.x * 3 + t.y) % 3;
      ctx.fillStyle = theme.flame[0];
      ctx.fillRect(x - 2, y - 3, 4, 4);
      ctx.fillRect(x - 1 + (f === 1 ? 1 : 0), y - 5 - (f === 2 ? 1 : 0), 1, 3);
      ctx.fillStyle = theme.flame[1];
      ctx.fillRect(x - 1, y - 2 - (f === 0 ? 1 : 0), 2, 3);
    }
  }

  private drawStairs(world: World) {
    const { ctx } = this;
    const theme = themeFor(world.floor);
    const x = world.dungeon.stairs.x * TILE - 4;
    const y = world.dungeon.stairs.y * TILE - 2;
    const open = world.hasKey || world.stairsOpen;
    ctx.fillStyle = "#15111d";
    ctx.fillRect(x - 1, y - 1, 26, 22);
    ctx.fillStyle = theme.brickLight;
    ctx.fillRect(x, y, 24, 20);
    ctx.fillStyle = theme.brick;
    ctx.fillRect(x + 1, y + 1, 23, 19);
    ctx.fillStyle = "#0a0710";
    ctx.fillRect(x + 3, y + 3, 18, 15);
    const steps = [theme.brickLight, theme.brick, theme.brickDark, "#1d1826"];
    steps.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + 3 + i, y + 14 - i * 3, 18 - i * 2, 3);
      ctx.fillStyle = "rgba(8,5,14,0.5)";
      ctx.fillRect(x + 3 + i, y + 16 - i * 3, 18 - i * 2, 1);
    });
    if (open) {
      const pulse = Math.floor(world.time * 3) % 2;
      ctx.fillStyle = "#f5cb5c";
      ctx.fillRect(x + 11, y + 5 + pulse, 2, 4);
      ctx.fillRect(x + 9, y + 8 + pulse, 6, 1);
      ctx.fillRect(x + 10, y + 9 + pulse, 4, 1);
      ctx.fillRect(x + 11, y + 10 + pulse, 2, 1);
      return;
    }
    // Iron grate and padlock while the floor is sealed.
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = "#15111d";
      ctx.fillRect(x + 3 + i * 4, y + 2, 2, 17);
      ctx.fillStyle = "#8c8a96";
      ctx.fillRect(x + 3 + i * 4, y + 2, 1, 17);
    }
    ctx.fillStyle = "#56546b";
    ctx.fillRect(x + 2, y + 6, 20, 1);
    ctx.fillRect(x + 2, y + 14, 20, 1);
    ctx.fillStyle = "#15111d";
    ctx.fillRect(x + 8, y + 6, 8, 9);
    ctx.fillStyle = "#b3762c";
    ctx.fillRect(x + 9, y + 9, 6, 5);
    ctx.fillStyle = "#f5cb5c";
    ctx.fillRect(x + 9, y + 9, 6, 1);
    ctx.fillRect(x + 10, y + 7, 1, 2);
    ctx.fillRect(x + 13, y + 7, 1, 2);
    ctx.fillStyle = "#15111d";
    ctx.fillRect(x + 11, y + 11, 2, 2);
  }

  /* -------------------------------------------------------------- actors */

  private drawActors(world: World) {
    const { ctx } = this;
    const queue: Array<{ y: number; paint: () => void }> = [];

    const { rack } = world.dungeon;
    const rackX = rack.x * TILE + 8;
    const rackY = rack.y * TILE + 8;
    if (world.hero.cls === "wanderer") queue.push({
      y: rackY - 4,
      paint: () => {
        const art = sprite("rack");
        ctx.drawImage(shadow(20), rackX - 10, rackY + 2);
        ctx.drawImage(art, rackX - 11, rackY - 17);
      },
    });
    world.dungeon.chests.forEach((c, i) => {
      const x = c.x * TILE + 8;
      const y = c.y * TILE + 8;
      queue.push({
        y,
        paint: () => {
          ctx.drawImage(shadow(16), x - 8, y + 3);
          ctx.drawImage(sprite(world.openedChests.has(i) ? "chestOpen" : "chest"), x - 8, y - 6);
        },
      });
    });
    for (const u of world.urns) {
      queue.push({
        y: u.y,
        paint: () => {
          ctx.drawImage(shadow(10), u.x - 5, u.y + 3);
          ctx.drawImage(sprite("urn"), u.x - 5, u.y - 6);
        },
      });
    }
    for (const m of world.monsters) queue.push({ y: m.y + m.r * 0.4, paint: () => this.drawMonster(world, m) });
    for (const c of world.corpses) queue.push({ y: c.y - 4, paint: () => this.drawCorpse(world, c) });
    queue.push({ y: world.hero.y, paint: () => this.drawHero(world) });
    queue.sort((a, b) => a.y - b.y);
    for (const item of queue) item.paint();
    this.drawHidden(world);
  }

  /** Big monsters can stand in front of the hero; show a ghost so you never lose yourself. */
  private drawHidden(world: World) {
    const { ctx } = this;
    const h = world.hero;
    const covered = world.monsters.some((m) => {
      if (m.r < 11 || m.y + m.r * 0.4 <= h.y) return false;
      const art = monsterArt(m.kind, themeFor(world.floor).variant).idle[0];
      return Math.abs(m.x - h.x) < art.width / 2 && m.y + m.r * 0.75 - art.height - m.z < h.y - 8;
    });
    if (!covered || h.dead) return;
    const sprites = heroSprites(this.look);
    const frame = h.moving ? sprites.walk[h.dir][Math.floor(h.walk) % 4] : sprites.idle[h.dir][0];
    ctx.globalAlpha = 0.6;
    ctx.drawImage(silhouette(frame, "#a6f5ff"), Math.round(h.x) - 8, Math.round(h.y) - 10);
    ctx.globalAlpha = 1;
  }

  private drawMonster(world: World, m: Monster) {
    const { ctx } = this;
    const art = monsterArt(m.kind, themeFor(world.floor).variant);
    const winding = m.state === "windup";
    const resting =
      m.state === "sleep" || m.stun > 0 || (m.state === "recover" && m.kind !== "bat") || (m.kind === "slime" && m.state === "chase");
    let frame: HTMLCanvasElement;
    if (winding) frame = art.windup;
    else if (m.state === "strike") frame = art.strike;
    else if (resting) frame = art.idle[Math.floor(world.time * 2.2 + m.id) % 2];
    else frame = art.move[Math.floor(m.anim * (m.kind === "bat" ? 1.6 : 1)) % 4];
    if (m.state !== "sleep" && world.hero.x < m.x - 3 && TURNS_TO_FACE.includes(m.kind)) frame = flipped(frame);

    const tremble = winding && !this.calm ? (Math.floor(m.t * 40) % 2 ? 1 : -1) : 0;
    const x = Math.round(m.x - frame.width / 2) + tremble;
    const ground = Math.round(m.y + m.r * 0.75);
    const y = Math.round(ground + 2 - frame.height - m.z);

    const under = Math.round(m.r * 2);
    ctx.drawImage(shadow(under), Math.round(m.x - under / 2), ground - 2);
    if (m.elite) {
      // Wardens wear a gold rim so they can be picked out of a crowd.
      const rim = silhouette(frame, "#f5cb5c");
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(rim, x + ox, y + oy);
    }
    const hot = m.flash > 0 || (winding && Math.floor(m.t * 12) % 2 === 1);
    if (m.kind === "wraith") ctx.globalAlpha = m.state === "strike" || hot ? 1 : 0.8;
    if (hot && m.boss) {
      // Bosses take hits constantly, so their flash is a wash that keeps the art readable.
      ctx.drawImage(frame, x, y);
      ctx.globalAlpha = 0.5;
      ctx.drawImage(silhouette(frame, "#fff6e0"), x, y);
    } else ctx.drawImage(hot ? silhouette(frame, "#fff6e0") : frame, x, y);
    ctx.globalAlpha = 1;

    if (m.ice > 0) {
      ctx.globalAlpha = 0.6;
      ctx.drawImage(silhouette(frame, "#a6f5ff"), x, y);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x + 4, y + 4, 1, 3);
      ctx.fillRect(x + 5, y + 4, 2, 1);
    } else if (m.burnT > 0 && !hot) {
      ctx.globalAlpha = 0.3;
      ctx.drawImage(silhouette(frame, "#ff8a35"), x, y);
      ctx.globalAlpha = 1;
    } else if (m.poisonT > 0 && !hot) {
      ctx.globalAlpha = 0.3;
      ctx.drawImage(silhouette(frame, "#5fae4b"), x, y);
      ctx.globalAlpha = 1;
    }

    if (m.stun > 0 && m.ice <= 0) {
      for (let i = 0; i < 3; i++) {
        const a = world.time * 7 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = "#ffe37d";
        ctx.fillRect(Math.round(m.x + Math.cos(a) * 6), Math.round(y - 1 + Math.sin(a) * 2), 2, 2);
      }
    } else if (m.state === "sleep" && !m.boss && Math.hypot(world.hero.x - m.x, world.hero.y - m.y) < 150) {
      const drift = (world.time * 0.6 + m.id * 0.37) % 1;
      ctx.globalAlpha = 1 - drift;
      this.text("Z", m.x + 5 + drift * 4, y - 2 - drift * 8, "#a6f5ff");
      ctx.globalAlpha = 1;
    }
  }

  /** A flash, then the body comes apart pixel by pixel. */
  private drawCorpse(world: World, c: World["corpses"][number]) {
    const { ctx } = this;
    const art = monsterArt(c.kind, themeFor(world.floor).variant);
    const frame = c.flip && TURNS_TO_FACE.includes(c.kind) ? flipped(art.idle[0]) : art.idle[0];
    const x = Math.round(c.x - frame.width / 2);
    const y = Math.round(c.y + 2 - frame.height);
    const k = c.t / (CORPSE_TIME * (c.boss ? 2 : 1));
    if (k < 0.18) {
      ctx.drawImage(silhouette(frame, "#fff6e0"), x, y);
      return;
    }
    const t = (k - 0.18) / 0.82;
    ctx.globalAlpha = 1 - t * t;
    for (const [px, py, color, seed] of pixelsOf(frame)) {
      ctx.fillStyle = color;
      ctx.fillRect(
        Math.round(x + px + (px - frame.width / 2) * t * 1.2 + (seed - 0.5) * 8 * t),
        Math.round(y + py + (py - frame.height * 0.7) * t * 0.6 + t * t * 14 - seed * 10 * t),
        1,
        1,
      );
    }
    ctx.globalAlpha = 1;
  }

  private drawHero(world: World) {
    const { ctx } = this;
    const h = world.hero;
    const sprites = heroSprites(this.look);
    const x = Math.round(h.x);
    const y = Math.round(h.y);

    if (h.dead) {
      ctx.save();
      ctx.translate(x, y - 3);
      ctx.rotate(Math.PI / 2);
      ctx.globalAlpha = 0.9;
      ctx.drawImage(sprites.idle[h.dir][0], -8, -10);
      ctx.restore();
      return;
    }

    ctx.drawImage(shadow(12), x - 6, y + 3);
    if (h.dashT > 0) {
      const ghost = silhouette(sprites.walk[h.dir][0], "#a6f5ff");
      for (let i = 1; i <= 3; i++) {
        ctx.globalAlpha = 0.32 - i * 0.08;
        ctx.drawImage(ghost, Math.round(h.x - h.dashX * i * 7) - 8, Math.round(h.y - h.dashY * i * 7) - 10);
      }
      ctx.globalAlpha = 1;
    }

    if (h.atkT > 0 && h.atkStyle !== "cast") this.drawTrail(world);
    const blink = h.invuln > 0.05 && h.hurt <= 0 && h.dashT <= 0 && world.time > 1 && Math.floor(world.time * 16) % 2 === 0;
    // Guard and rage show as a coloured rim that hugs the hero.
    const buff = h.buffs[h.buffs.length - 1];
    const aura = h.guardT > 0 ? "#f5cb5c" : h.rageT > 0 ? "#ff5b49" : (buff?.color ?? "");
    if (aura && (h.guardT > 0 ? h.guardT : h.rageT > 0 ? h.rageT : (buff?.t ?? 0)) * 6 % 2 > 0.3) {
      const pose = h.moving ? sprites.walk[h.dir][Math.floor(h.walk) % 4] : sprites.idle[h.dir][Math.floor(world.time * 2) % 2];
      const lift = h.moving && Math.floor(h.walk) % 2 ? 1 : 0;
      const rim = silhouette(pose, aura);
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(rim, x - 8 + ox, y - 10 - lift + oy);
    }
    drawFigure(ctx, h.x, h.y - h.z, this.look, {
      dir: h.dir,
      walk: h.moving ? Math.floor(h.walk) % 4 : null,
      breath: Math.floor(world.time * 2) % 2,
      weapon: world.weapon,
      level: h.weapon,
      aim: Math.atan2(h.faceY, h.faceX),
      swing: h.atkT > 0 ? { p: 1 - h.atkT / h.atkDur, angle: h.atkAngle, side: h.atkSide, style: h.atkStyle, arc: h.atkArc, reach: h.atkReach } : null,
      draw: h.drawT >= 0 ? Math.min(1, h.drawT / BOW_FULL) : -1,
      flash: h.hurt > 0.18,
      alpha: blink ? 0.55 : 1,
    });
    // A glint tells you the string is as far back as it goes.
    if (h.drawT >= BOW_FULL * 0.9) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(Math.round(h.x + h.faceX * 12), Math.round(h.y - 1 + h.faceY * 12) - 1, 1, 3);
      ctx.fillRect(Math.round(h.x + h.faceX * 12) - 1, Math.round(h.y - 1 + h.faceY * 12), 3, 1);
    }

    if (h.ward > 0) {
      const spin = world.time * 2;
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        ctx.fillStyle = (i + Math.floor(spin * 6)) % 8 < 2 ? "#ffffff" : "#84dbe2";
        ctx.fillRect(Math.round(h.x + Math.cos(a) * 13), Math.round(h.y - 2 + Math.sin(a) * 12), 1, 1);
      }
      ctx.globalAlpha = 0.16;
      this.disc(h.x, h.y - 2, 13, "#4384d3", 0.95);
      ctx.globalAlpha = 1;
    }

    if (h.blades) {
      for (let i = 0; i < h.blades.count; i++) {
        const b = world.blade(i);
        const angle = Math.atan2(b.y - h.y, b.x - h.x) - Math.PI / 2;
        ctx.globalAlpha = 0.5;
        this.disc(b.x, b.y, 4, h.blades.color, 1);
        ctx.globalAlpha = 1;
        const art = weaponSprite(world.weapon === "axe" ? "axe" : world.weapon === "spear" ? "spear" : "sword", h.weapon, angle);
        ctx.drawImage(art.image, Math.round(b.x) - art.r, Math.round(b.y) - art.r);
      }
    }

    for (let i = 0; i < world.boon("orbit"); i++) {
      const o = world.lantern(i);
      ctx.fillStyle = "#4384d3";
      ctx.fillRect(Math.round(o.x) - 2, Math.round(o.y) - 2, 5, 5);
      ctx.fillStyle = "#a6f5ff";
      ctx.fillRect(Math.round(o.x) - 1, Math.round(o.y) - 1, 3, 3);
      ctx.fillStyle = "#fff6e0";
      ctx.fillRect(Math.round(o.x), Math.round(o.y), 1, 1);
    }
  }

  /** The smear a blade leaves behind, plotted pixel by pixel so it never looks smoother than the art. */
  private drawTrail(world: World) {
    const { ctx } = this;
    const h = world.hero;
    const tint = weaponTint(h.weapon);
    const ox = h.x;
    const oy = h.y - 1;
    const p = 1 - h.atkT / h.atkDur;
    const eased = 1 - (1 - p) ** 2;

    if (h.atkStyle === "thrust") {
      const cos = Math.cos(h.atkAngle);
      const sin = Math.sin(h.atkAngle);
      const tip = 14 + Math.sin(Math.min(1, p * 1.25) * Math.PI) * (h.atkReach - 14);
      ctx.fillStyle = "#fff6e0";
      for (const side of [-4, 4]) {
        for (let d = tip * 0.45; d < tip; d += 1) {
          ctx.globalAlpha = ((d - tip * 0.45) / (tip * 0.55)) * (1 - p);
          ctx.fillRect(Math.round(ox + cos * d - sin * side), Math.round(oy + sin * d + cos * side), 1, 1);
        }
      }
      ctx.globalAlpha = 1;
      return;
    }

    const now = h.atkAngle + (-h.atkArc + h.atkArc * 2 * eased) * h.atkSide;
    const reach = Math.round(h.atkReach);
    const thickness = world.weapon === "axe" ? 0.45 : world.weapon === "daggers" ? 0.72 : 0.55;
    for (let y = -reach; y <= reach; y++) {
      for (let x = -reach; x <= reach; x++) {
        const d = Math.hypot(x, y);
        if (d > reach || d < reach * 0.4) continue;
        let behind = (now - Math.atan2(y, x)) * h.atkSide;
        behind = Math.atan2(Math.sin(behind), Math.cos(behind));
        if (behind < 0) continue;
        const age = behind / Math.min(1.8, h.atkArc * 2 * eased + 0.01);
        // The smear tapers toward its tail.
        if (age > 1 || d < reach * (thickness + age * 0.4)) continue;
        ctx.globalAlpha = (1 - age) * (1 - p * 0.5);
        ctx.fillStyle = age < 0.25 ? "#fff6e0" : tint;
        ctx.fillRect(Math.round(ox + x), Math.round(oy + y), 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawShots(world: World) {
    const { ctx } = this;
    for (const s of world.shots) {
      const x = Math.round(s.x);
      // Shots fly at chest height, a little above their shadow on the floor.
      const y = Math.round(s.y) - 3;
      if (s.kind === "arrow" || s.kind === "knife" || s.kind === "venom" || s.kind === "frost" || s.kind === "lance" || s.kind === "axe") {
        const id = s.kind === "venom" ? "knife" : s.kind === "frost" ? "arrow" : s.kind === "lance" ? "spear" : s.kind;
        const angle = s.kind === "axe" ? world.time * 20 : Math.atan2(s.vy, s.vx);
        if (s.kind === "frost") this.disc(x, y, 5, "#84dbe2", 1);
        const art = weaponSprite(id, world.hero.weapon, angle);
        ctx.drawImage(art.image, x - art.r, y - art.r);
        if (s.kind === "venom") {
          ctx.fillStyle = "#7fc95a";
          ctx.fillRect(Math.round(x - s.vx * 0.02), Math.round(y - s.vy * 0.02), 2, 2);
        }
      } else if (s.kind === "crescent") {
        const heading = Math.atan2(s.vy, s.vx);
        for (let i = -14; i <= 14; i++) {
          const a = heading + (i / 14) * 1.25;
          const thick = Math.round(4 * (1 - Math.abs(i) / 15)) + 1;
          for (let t = 0; t < thick; t++) {
            ctx.fillStyle = t === 0 ? "#ffffff" : t < 3 ? weaponTint(world.hero.weapon) : "#84dbe2";
            ctx.fillRect(Math.round(x + Math.cos(a) * (s.r + 2 - t) - Math.cos(heading) * 5), Math.round(y + Math.sin(a) * (s.r + 2 - t) - Math.sin(heading) * 5), 2, 2);
          }
        }
      } else if (s.kind === "ice") {
        ctx.fillStyle = "#15111d";
        ctx.fillRect(x - 4, y - 1, 8, 3);
        ctx.fillRect(x - 1, y - 4, 3, 8);
        ctx.fillStyle = "#84dbe2";
        ctx.fillRect(x - 3, y, 7, 1);
        ctx.fillRect(x, y - 3, 1, 7);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x - 1, y - 1, 3, 3);
      } else if (s.kind === "arcane") {
        const pulse = Math.floor(world.time * 16) % 2;
        this.disc(x, y, 5 + pulse, "#29477f", 1);
        this.disc(x, y, 4, "#4384d3", 1);
        this.disc(x, y, 2, "#dbfbf6", 1);
      } else if (s.kind === "fire" || s.kind === "ember") {
        const flick = Math.floor(world.time * 20) % 2;
        ctx.fillStyle = "#cf3b40";
        ctx.fillRect(x - 3, y - 2, 6, 5);
        ctx.fillRect(x - 2, y - 3, 4, 7);
        ctx.fillStyle = "#e8803a";
        ctx.fillRect(x - 2, y - 2, 4 + flick, 4);
        ctx.fillStyle = "#ffe37d";
        ctx.fillRect(x - 1, y - 1, 2, 2);
      } else if (s.kind === "bone") {
        const spin = Math.floor(s.life * 14) % 4;
        const [ax, ay] = [[1, 0], [1, 1], [0, 1], [-1, 1]][spin];
        ctx.fillStyle = "#15111d";
        for (let i = -3; i <= 3; i++) ctx.fillRect(x + ax * i - 1, y + ay * i - 1, 3, 3);
        ctx.fillStyle = "#f4ecd8";
        for (let i = -3; i <= 3; i++) ctx.fillRect(x + ax * i, y + ay * i, 1, 1);
        ctx.fillRect(x + ax * 3 - 1, y + ay * 3, 2, 1);
        ctx.fillRect(x - ax * 3, y - ay * 3 - 1, 1, 2);
      } else {
        const [edge, body, core] = s.kind === "glob" ? ["#2f6847", "#5fae4b", "#b4de6c"] : ["#7d2036", "#ff5b49", "#ffe37d"];
        ctx.fillStyle = "#15111d";
        ctx.fillRect(x - 4, y - 3, 8, 6);
        ctx.fillRect(x - 3, y - 4, 6, 8);
        ctx.fillStyle = edge;
        ctx.fillRect(x - 3, y - 3, 6, 6);
        ctx.fillStyle = body;
        ctx.fillRect(x - 3, y - 3, 5, 5);
        ctx.fillStyle = core;
        ctx.fillRect(x - 2, y - 2, 2, 2);
      }
    }
  }

  /* --------------------------------------------------------------- light */

  /** Torches the hero has laid eyes on, with their current flicker. */
  private litTorches(world: World) {
    const { torches, seen, w } = world.dungeon;
    return torches
      .filter((t) => seen[(t.y + 1) * w + t.x])
      .map((t) => ({ x: t.x * TILE + 8, y: t.y * TILE + 10, sway: this.calm ? 0 : Math.sin(world.time * 9 + t.x * 5) * 1.8 }));
  }

  /**
   * A pre-rendered radial sprite, so a lamp is one blit instead of several
   * filled circles. Falloff matches the old stacked bands closely enough.
   */
  private radial(key: string, make: (c: CanvasRenderingContext2D, size: number) => void, size = 160): HTMLCanvasElement {
    let sprite = this.radials.get(key);
    if (!sprite) {
      sprite = document.createElement("canvas");
      sprite.width = sprite.height = size;
      make(sprite.getContext("2d")!, size);
      this.radials.set(key, sprite);
    }
    return sprite;
  }

  /** Soft light that fades to nothing at its rim. */
  private holeSprite() {
    return this.radial("hole", (c, size) => {
      const r = size / 2;
      const g = c.createRadialGradient(r, r, 0, r, r, r);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(0.42, "rgba(0,0,0,0.86)");
      g.addColorStop(0.74, "rgba(0,0,0,0.42)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, size, size);
    });
  }

  /** A warm tint for glows, tinted per colour and cached. */
  private glowSprite(color: string) {
    return this.radial(`glow:${color}`, (c, size) => {
      const r = size / 2;
      const g = c.createRadialGradient(r, r, 0, r, r, r);
      g.addColorStop(0, color);
      g.addColorStop(0.55, color);
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, size, size);
    }, 128);
  }

  /** Flames tint the stone around them. Drawn beneath the actors, so nobody looks washed out. */
  private drawGlow(world: World) {
    const { ctx } = this;
    const { hero } = world;
    const { glow } = themeFor(world.floor);
    const blit = (x: number, y: number, r: number, color: string, alpha: number) => {
      ctx.globalAlpha = alpha;
      ctx.drawImage(this.glowSprite(color), Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2));
    };
    ctx.globalCompositeOperation = "lighter";
    for (const t of this.litTorches(world)) blit(t.x, t.y, 46 + t.sway, `rgba(${glow},1)`, 0.055);
    blit(hero.x, hero.y, 74, "rgba(255,176,92,1)", 0.026);
    for (const s of world.shots) {
      if (s.kind === "fire") blit(s.x, s.y, 22, "rgba(255,130,50,1)", 0.09);
      else if (s.kind === "arcane") blit(s.x, s.y, 22, "rgba(80,170,255,1)", 0.09);
    }
    for (const z of world.zones) if (z.kind !== "warn") blit(z.x, z.y, z.r + 8, "rgba(255,110,40,1)", 0.06);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  private drawLight(world: World, cx: number, cy: number) {
    const { lightCtx: g, vw, vh } = this;
    const { dungeon, hero } = world;
    const { gloom } = themeFor(world.floor);
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, vw, vh);
    g.fillStyle = `rgb(${gloom})`;
    g.fillRect(0, 0, vw, vh);

    const sway = this.calm ? 0 : Math.sin(world.time * 11) * 1.2 + Math.sin(world.time * 23) * 0.8;
    const lamp = (x: number, y: number, radius: number, strength: number) => {
      g.globalAlpha = Math.min(1, strength * 2.4);
      g.drawImage(this.holeSprite(), Math.round(x - cx - radius), Math.round(y - cy - radius), Math.round(radius * 2), Math.round(radius * 2));
    };
    g.globalCompositeOperation = "destination-out";
    lamp(hero.x, hero.y, 112 + sway, 0.42);
    for (const t of this.litTorches(world)) lamp(t.x, t.y + 6, 54 + t.sway, 0.34);
    for (const s of world.shots) lamp(s.x, s.y, s.foe || s.kind === "arrow" || s.kind === "knife" ? 16 : 30, 0.3);
    for (const z of world.zones) if (z.kind !== "warn") lamp(z.x, z.y, z.r + 14, 0.25);
    if (world.hasKey || world.stairsOpen) lamp(dungeon.stairs.x * TILE + 8, dungeon.stairs.y * TILE + 8, 44, 0.3);
    if (world.boss && !world.boss.dead) lamp(world.boss.x, world.boss.y, 54, 0.25);
    g.globalAlpha = 1;
    this.ctx.drawImage(this.light, 0, 0);
  }

  /** Cuts the lit patches out of the fog mask, so the seen world is bright. */
  /**
   * Dark over the unexplored, dim over the seen, and clear inside the lamps.
   * Painted from the cached mask in world coordinates, once per frame.
   */
  private drawFog(world: World, cx: number, cy: number, gloom: string) {
    const fog = this.fogMask(world, gloom);
    if (!fog) return;
    const { ctx, vw, vh } = this;
    const slice = this.fogSlice(vw, vh);
    const g = slice.getContext("2d")!;
    const sx = Math.max(0, cx);
    const sy = Math.max(0, cy);
    const sw = Math.min(fog.width, cx + vw) - sx;
    const sh = Math.min(fog.height, cy + vh) - sy;
    if (sw <= 0 || sh <= 0) return;
    // Straight over the world: it is already shaped by the seen tiles, and the
    // hero's own lamp plus torches light it further.
    g.clearRect(0, 0, vw, vh);
    g.drawImage(fog, sx, sy, sw, sh, sx - cx, sy - cy, sw, sh);
    g.globalCompositeOperation = "destination-out";
    const clear = (x: number, y: number, r: number, strength: number) => {
      g.globalAlpha = Math.min(1, strength * 2.1);
      g.drawImage(this.holeSprite(), Math.round(x - cx - r), Math.round(y - cy - r), Math.round(r * 2), Math.round(r * 2));
    };
    const sway = this.calm ? 0 : Math.sin(world.time * 11) * 1.2 + Math.sin(world.time * 23) * 0.8;
    clear(world.hero.x, world.hero.y, 128 + sway, 0.62);
    for (const t of this.litTorches(world)) clear(t.x, t.y + 6, 62 + t.sway, 0.5);
    if (world.hasKey || world.stairsOpen) clear(world.dungeon.stairs.x * TILE + 8, world.dungeon.stairs.y * TILE + 8, 54, 0.45);
    if (world.boss && !world.boss.dead) clear(world.boss.x, world.boss.y, 60, 0.4);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    ctx.drawImage(slice, 0, 0);
  }

  private slices = new Map<string, HTMLCanvasElement>();

  /** A canvas the size of the view, reused across frames. */
  private fogSlice(vw: number, vh: number) {
    const key = `${vw}x${vh}`;
    let slice = this.slices.get(key);
    if (!slice || slice.width !== vw || slice.height !== vh) {
      slice = document.createElement("canvas");
      slice.width = vw;
      slice.height = vh;
      this.slices.set(key, slice);
    }
    return slice;
  }

  private fogMasks = new Map<string, { version: number; canvas: HTMLCanvasElement }>();

  /**
   * Solid darkness over every tile the hero has not seen, with a dithered
   * edge. Kept between frames: it only changes when new ground is revealed.
   */
  private fogMask(world: World, gloom: string) {
    const { dungeon } = world;
    const key = `${world.floor}:${gloom}`;
    const cached = this.fogMasks.get(key);
    if (cached && cached.version === dungeon.seenVersion) return cached.canvas;
    const dither = this.fogFor(gloom);
    const known = (tx: number, ty: number) => tx >= 0 && ty >= 0 && tx < dungeon.w && ty < dungeon.h && dungeon.seen[ty * dungeon.w + tx] === 1;
    const canvas = document.createElement("canvas");
    canvas.width = dungeon.w * TILE;
    canvas.height = dungeon.h * TILE;
    const c = canvas.getContext("2d")!;
    c.fillStyle = `rgb(${gloom})`;
    for (let ty = 0; ty < dungeon.h; ty++) {
      for (let tx = 0; tx < dungeon.w; tx++) {
        const px = tx * TILE;
        const py = ty * TILE;
        if (!known(tx, ty)) {
          c.fillRect(px, py, TILE, TILE);
          continue;
        }
        for (const { ox, oy, art } of dither) {
          if (known(tx + ox, ty + oy)) continue;
          // A diagonal gap only matters when both of its sides are visible.
          if (ox && oy && (!known(tx + ox, ty) || !known(tx, ty + oy))) continue;
          c.drawImage(art, px, py);
        }
      }
    }
    this.fogMasks.set(key, { version: dungeon.seenVersion, canvas });
    // Older floors are never revisited; keep at most a couple of these around.
    if (this.fogMasks.size > 2) {
      const oldest = [...this.fogMasks.keys()].find((k) => k !== key);
      if (oldest) this.fogMasks.delete(oldest);
    }
    return canvas;
  }

  private radials = new Map<string, HTMLCanvasElement>();
  private fogSets = new Map<string, Array<{ ox: number; oy: number; art: HTMLCanvasElement }>>();

  /** Eight dithered tiles, one for each direction the unknown can lie in. */
  private fogFor(gloom: string) {
    const cached = this.fogSets.get(gloom);
    if (cached) return cached;
    const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const depth = 13;
    const set = [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([ox, oy]) => {
      const art = document.createElement("canvas");
      art.width = TILE;
      art.height = TILE;
      const c = art.getContext("2d")!;
      c.fillStyle = `rgb(${gloom})`;
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const dx = ox < 0 ? x : ox > 0 ? TILE - 1 - x : 0;
          const dy = oy < 0 ? y : oy > 0 ? TILE - 1 - y : 0;
          if (1 - Math.hypot(dx, dy) / depth > (bayer[(y % 4) * 4 + (x % 4)] + 0.5) / 16) c.fillRect(x, y, 1, 1);
        }
      }
      return { ox, oy, art };
    });
    this.fogSets.set(gloom, set);
    return set;
  }

  /* ------------------------------------------------------------- overlay */

  private disc(x: number, y: number, r: number, color: string, flat = 0.75) {
    const { ctx } = this;
    ctx.fillStyle = color;
    const ry = Math.round(r * flat);
    for (let dy = -ry; dy <= ry; dy++) {
      const half = Math.round(r * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2)));
      ctx.fillRect(Math.round(x) - half, Math.round(y) + dy, half * 2, 1);
    }
  }

  /** Attack warnings sit above the darkness so they are never missed. */
  private drawWarnings(world: World) {
    const { ctx } = this;
    for (const z of world.zones) {
      if (z.kind !== "warn" || z.t < 0) continue;
      const k = Math.min(1, z.t / z.dur);
      ctx.globalAlpha = 0.2;
      this.disc(z.x, z.y, z.r, "#cf3b40", 1);
      ctx.globalAlpha = 0.42;
      this.disc(z.x, z.y, z.r * k, "#ff5b49", 1);
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = "#ff5b49";
      const n = Math.round(z.r * 5);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        ctx.fillRect(Math.round(z.x + Math.cos(a) * z.r), Math.round(z.y + Math.sin(a) * z.r), 1, 1);
      }
      ctx.globalAlpha = 1;
    }
    for (const m of world.monsters) {
      const charging = m.state === "windup" && (m.kind === "gnasher" || (m.kind === "slagheart" && m.move === 0) || (m.kind === "hollowking" && m.move === 2));
      if (!charging) continue;
      // Dashes along the line a charge is about to take.
      ctx.fillStyle = "#ff5b49";
      const offset = Math.floor(m.t * 40) % 8;
      for (let i = 14 + offset; i < 92; i += 8) {
        ctx.globalAlpha = 0.8 * (1 - i / 110);
        ctx.fillRect(Math.round(m.x + m.dx * i) - 1, Math.round(m.y + m.dy * i) - 1, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }

  /** Ground effects and familiars left behind by skills. */
  private drawFields(world: World) {
    const { ctx } = this;
    for (const f of world.fields) {
      const fade = Math.min(1, (f.dur - f.t) * 2.5, f.t * 6);
      if (f.shoot) {
        const bob = Math.round(Math.sin(world.time * 5 + f.x) * 2);
        ctx.drawImage(shadow(8), Math.round(f.x) - 4, Math.round(f.y) + 2);
        ctx.globalAlpha = 0.9 * fade;
        this.disc(f.x, f.y - 5 + bob, 5, "#15111d", 1);
        this.disc(f.x, f.y - 5 + bob, 4, f.color, 1);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(Math.round(f.x) - 2, Math.round(f.y) - 6 + bob, 1, 2);
        ctx.fillRect(Math.round(f.x) + 1, Math.round(f.y) - 6 + bob, 1, 2);
        ctx.globalAlpha = 1;
        continue;
      }
      ctx.globalAlpha = 0.24 * fade;
      this.disc(f.x, f.y, f.r, f.color, 0.82);
      ctx.globalAlpha = 0.9 * fade;
      ctx.fillStyle = f.color;
      const spin = world.time * (f.pull ? 4 : 0.8);
      const dots = Math.round(f.r * 1.6);
      for (let i = 0; i < dots; i++) {
        const a = (i / dots) * Math.PI * 2 + spin;
        ctx.fillRect(Math.round(f.x + Math.cos(a) * f.r), Math.round(f.y + Math.sin(a) * f.r * 0.82), 2, 1);
      }
      // Motes rise from calm ground and spiral into a vortex.
      for (let i = 0; i < 14; i++) {
        const k = (world.time * (f.pull ? 1.4 : 0.6) + i * 0.173) % 1;
        const a = i * 2.4 + (f.pull ? k * 5 : 0);
        const d = f.pull ? f.r * (1 - k) : f.r * ((i * 0.37) % 1);
        ctx.fillRect(Math.round(f.x + Math.cos(a) * d), Math.round(f.y + Math.sin(a) * d * 0.82 - (f.pull ? 0 : k * 14)), 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }

  /** Skill pictures: lightning, meteors, falling arrows and cuts. */
  private drawFx(world: World) {
    const { ctx } = this;
    const line = (x0: number, y0: number, x1: number, y1: number, color: string, size = 1) => {
      ctx.fillStyle = color;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
      for (let i = 0; i <= steps; i++) ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), size, size);
    };
    for (const f of world.fx) {
      const k = f.t / f.dur;
      if (f.kind === "lightning" && f.points) {
        ctx.globalAlpha = 1 - k * k;
        for (let i = 1; i < f.points.length; i++) {
          const a = f.points[i - 1];
          const b = f.points[i];
          const bends = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 9));
          let px = a.x;
          let py = a.y;
          for (let j = 1; j <= bends; j++) {
            const wild = j === bends || this.calm ? 0 : 5;
            const x = a.x + ((b.x - a.x) * j) / bends + (Math.random() - 0.5) * wild;
            const y = a.y + ((b.y - a.y) * j) / bends + (Math.random() - 0.5) * wild;
            line(px, py, x, y, "#4384d3", 3);
            line(px, py, x, y, "#ffffff", 1);
            px = x;
            py = y;
          }
        }
      } else if (f.kind === "meteor") {
        const r = f.r ?? 28;
        ctx.globalAlpha = 0.25 + k * 0.25;
        this.disc(f.x, f.y, r * k, "#e8803a", 0.85);
        ctx.globalAlpha = 1;
        const y = f.y - (1 - k) * 150;
        const x = f.x + (1 - k) * 60;
        for (let i = 5; i > 0; i--) this.disc(x + i * 3, y - i * 8, 7 - i, i > 2 ? "#cf3b40" : "#e8803a", 1);
        this.disc(x, y, 8, "#7d2036", 1);
        this.disc(x - 1, y + 1, 6, "#e8803a", 1);
        this.disc(x - 1, y + 2, 3, "#ffe37d", 1);
      } else if (f.kind === "pillar") {
        const r = (f.r ?? 20) * 0.6;
        ctx.globalAlpha = k < 0.8 ? 0.35 + k * 0.4 : 1;
        ctx.fillStyle = "#f5cb5c";
        ctx.fillRect(Math.round(f.x - r * k), Math.round(f.y - 120), Math.max(1, Math.round(r * k * 2)), 120);
        ctx.fillStyle = "#fff6e0";
        ctx.fillRect(Math.round(f.x - r * k * 0.4), Math.round(f.y - 120), Math.max(1, Math.round(r * k * 0.8)), 120);
      } else if (f.kind === "thunder") {
        ctx.globalAlpha = 1;
        let px = f.x + 6;
        let py = f.y - 110;
        for (let i = 1; i <= 7; i++) {
          const x = f.x + (i === 7 ? 0 : (Math.random() - 0.5) * 14);
          const y = f.y - 110 + (i * 110) / 7;
          line(px, py, x, y, "#4384d3", 3);
          line(px, py, x, y, "#ffffff", 1);
          px = x;
          py = y;
        }
      } else if (f.kind === "beam" && f.points) {
        const end = f.points[0];
        const width = (f.r ?? 10) * (1 - k);
        const length = Math.hypot(end.x - f.x, end.y - f.y) || 1;
        const nx = -(end.y - f.y) / length;
        const ny = (end.x - f.x) / length;
        ctx.globalAlpha = 1 - k * 0.7;
        for (let o = -width / 2; o <= width / 2; o += 1) {
          const edge = Math.abs(o) > width * 0.22;
          line(f.x + nx * o, f.y + ny * o, end.x + nx * o, end.y + ny * o, edge ? "#f5cb5c" : "#ffffff", 1);
        }
      } else if (f.kind === "lancefall") {
        const y = f.y - (1 - k) * 80;
        line(f.x, y - 16, f.x, y - 3, "#bf8550", 2);
        line(f.x, y - 4, f.x, y, "#ffffff", 2);
        ctx.fillStyle = "#cbc8c6";
        ctx.fillRect(Math.round(f.x) - 2, Math.round(y) - 5, 6, 2);
      } else if (f.kind === "arrowfall") {
        const y = f.y - (1 - k) * 70;
        line(f.x, y - 9, f.x, y, "#bf8550");
        line(f.x, y - 2, f.x, y, "#ffffff");
      } else if (f.kind === "slash") {
        const reach = 14 * Math.min(1, k * 2 + 0.3);
        const cos = Math.cos(f.angle ?? 0) * reach;
        const sin = Math.sin(f.angle ?? 0) * reach;
        ctx.globalAlpha = 1 - k * 0.6;
        line(f.x - cos, f.y - 3 - sin, f.x + cos, f.y - 3 + sin, "#ffffff", 2);
      }
      ctx.globalAlpha = 1;
    }
  }

  private drawMarks(world: World) {
    const { ctx } = this;
    for (const m of world.monsters) {
      const tall = monsterArt(m.kind, themeFor(world.floor).variant).idle[0].height;
      const top = Math.round(m.y + m.r * 0.75 - tall - 4 - m.z);
      if (m.state === "windup" && !m.boss) this.text("!", m.x, top - 4, "#ff5b49", 1);
      if (m.boss || m.hp >= m.maxHp) continue;
      const w = m.elite ? 20 : 12;
      const x = Math.round(m.x - w / 2);
      ctx.fillStyle = "#15111d";
      ctx.fillRect(x - 1, top + 2, w + 2, 4);
      ctx.fillStyle = m.elite ? "#f5cb5c" : "#cf3b40";
      ctx.fillRect(x, top + 3, Math.max(1, Math.round((m.hp / m.maxHp) * w)), 2);
    }
  }

  /** Arrow at the edge of the screen toward the next goal. */
  private drawPointer(world: World, cx: number, cy: number) {
    const goal = world.objective;
    if (!goal || world.hero.dead || world.cleared) return;
    const { ctx, vw, vh } = this;
    const hx = world.hero.x - cx;
    const hy = world.hero.y - cy;
    const dx = goal.x - cx - hx;
    const dy = goal.y - cy - hy;
    const d = Math.hypot(dx, dy);
    const inView = goal.x - cx > 12 && goal.y - cy > 12 && goal.x - cx < vw - 12 && goal.y - cy < vh - 12;
    if (d < 70 || (inView && d < 100)) return;
    const a = Math.atan2(dy, dx);
    const r = 46 + (this.calm ? 0 : Math.sin(world.time * 4) * 1.5);
    const px = hx + Math.cos(a) * r;
    const py = hy + Math.sin(a) * r;
    const color = goal.kind === "stairs" || goal.kind === "key" ? "#f5cb5c" : "#ff5b49";
    // Test every pixel in the box against the triangle, so rotation leaves no gaps.
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const pixels: Array<[number, number]> = [];
    for (let y = -7; y <= 7; y++) {
      for (let x = -7; x <= 7; x++) {
        const along = x * cos + y * sin;
        const across = Math.abs(-x * sin + y * cos);
        if (along > -2.5 && along + across * 1.3 < 3.8) pixels.push([Math.round(px) + x, Math.round(py) + y]);
      }
    }
    ctx.fillStyle = "#15111d";
    for (const [x, y] of pixels) ctx.fillRect(x - 1, y - 1, 3, 3);
    ctx.fillStyle = color;
    for (const [x, y] of pixels) ctx.fillRect(x, y, 1, 1);
  }

  /** One pixel per tile; the page scales it up. */
  drawMinimap(canvas: HTMLCanvasElement, world: World) {
    const { dungeon, hero } = world;
    const { w, h, tiles, seen } = dungeon;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const g = canvas.getContext("2d")!;
    const theme = themeFor(world.floor);
    g.clearRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!seen[y * w + x] || tiles[y * w + x] !== FLOOR) continue;
        g.fillStyle = theme.wallRim;
        g.fillRect(x, y, 1, 1);
      }
    }
    const dot = (px: number, py: number, color: string, size = 2) => {
      g.fillStyle = color;
      g.fillRect(Math.floor(px / TILE), Math.floor(py / TILE), size, size);
    };
    dungeon.chests.forEach((c, i) => {
      if (seen[c.y * w + c.x] && !world.openedChests.has(i)) dot(c.x * TILE, c.y * TILE, "#e8803a");
    });
    if (hero.cls === "wanderer" && seen[dungeon.rack.y * w + dungeon.rack.x]) dot(dungeon.rack.x * TILE, dungeon.rack.y * TILE, "#84dbe2");
    const { stairs } = dungeon;
    if (seen[stairs.y * w + stairs.x] || world.hasKey || world.stairsOpen) {
      if (!world.boss || world.stairsOpen) dot(stairs.x * TILE, stairs.y * TILE, "#f5cb5c", 3);
    }
    for (const m of world.monsters) {
      const near = Math.hypot(m.x - hero.x, m.y - hero.y) < 140;
      if (m.boss || m.elite) dot(m.x, m.y, "#ff5b49", 3);
      else if (near && m.state !== "sleep") dot(m.x, m.y, "#cf3b40", 1);
    }
    dot(hero.x, hero.y, "#fff6e0", 2);
  }
}

/** Name used by the boss bar. */
export const bossName = (world: World) => (world.boss ? MONSTERS[world.boss.kind].name : "");
