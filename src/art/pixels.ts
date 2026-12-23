/** A tiny pixel canvas for painting sprites in code: shapes, hand-drawn rows and an automatic outline. */

export const INK = "#15111d";

/** Four tones, from deepest shadow to highlight. */
export type Ramp = readonly [string, string, string, string];
export type Point = [number, number];
type Paint = string | ((x: number, y: number) => string);

export class Pixels {
  readonly w: number;
  readonly h: number;
  private data: Array<string | null>;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Array<string | null>(w * h).fill(null);
  }

  get(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.data[y * this.w + x] : null;
  }

  set(x: number, y: number, color: string) {
    const px = Math.floor(x);
    const py = Math.floor(y);
    if (px >= 0 && py >= 0 && px < this.w && py < this.h) this.data[py * this.w + px] = color;
  }

  rect(x: number, y: number, w: number, h: number, color: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, color);
  }

  disc(cx: number, cy: number, rx: number, ry: number, color: string) {
    this.each(cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => {
      if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.set(x, y, color);
    });
  }

  /** A rounded form lit from the upper left, shaded in four flat tones. */
  ball(cx: number, cy: number, rx: number, ry: number, ramp: Ramp, floor = this.h) {
    this.each(cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      const d = nx * nx + ny * ny;
      if (d > 1 || y >= floor) return;
      const light = -0.45 * nx - 0.65 * ny + 0.6 * Math.sqrt(1 - d);
      this.set(x, y, ramp[light > 0.86 ? 3 : light > 0.4 ? 2 : light > -0.08 ? 1 : 0]);
    });
  }

  /** A chunky slab with lit top and left edges and clipped corners. */
  block(x: number, y: number, w: number, h: number, ramp: Ramp) {
    const left = Math.round(x);
    const top = Math.round(y);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        if ((i === 0 || i === w - 1) && (j === 0 || j === h - 1)) continue;
        const tone = j === 0 || i === 0 ? 3 : j === h - 1 || i === w - 1 ? 0 : i > w * 0.6 || j > h * 0.65 ? 1 : 2;
        this.set(left + i, top + j, ramp[tone]);
      }
    }
  }

  poly(points: Point[], paint: Paint) {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    this.each(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y) => {
      const px = x + 0.5;
      const py = y + 0.5;
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i];
        const [xj, yj] = points[j];
        if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) this.set(x, y, typeof paint === "string" ? paint : paint(x, y));
    });
  }

  line(x0: number, y0: number, x1: number, y1: number, color: string, thick = 1) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / steps);
      const y = Math.round(y0 + ((y1 - y0) * i) / steps);
      this.set(x, y, color);
      if (thick > 1) this.set(x + 1, y, color);
    }
  }

  /** Paints hand-drawn rows. Characters missing from `colors` (like '.') stay clear. */
  stamp(rows: readonly string[], x: number, y: number, colors: Record<string, string>) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const color = colors[row[i]];
        if (color) this.set(x + i, y + j, color);
      }
    });
  }

  /** Wraps everything painted so far in a one-pixel dark edge. */
  outline(color = INK) {
    const edge: number[] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)) continue;
        const near = [this.get(x - 1, y), this.get(x + 1, y), this.get(x, y - 1), this.get(x, y + 1)];
        if (near.some((c) => c && c !== color)) edge.push(y * this.w + x);
      }
    }
    for (const i of edge) this.data[i] = color;
    return this;
  }

  canvas(): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.width = this.w;
    canvas.height = this.h;
    const ctx = canvas.getContext("2d")!;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const color = this.data[y * this.w + x];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return canvas;
  }

  private each(x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => void) {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(this.h - 1, Math.ceil(y1)); y++) {
      for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(this.w - 1, Math.ceil(x1)); x++) fn(x, y);
    }
  }
}

export function mix(a: string, b: string, t: number) {
  const from = parseInt(a.slice(1), 16);
  const to = parseInt(b.slice(1), 16);
  const channel = (shift: number) => Math.round(((from >> shift) & 255) * (1 - t) + ((to >> shift) & 255) * t);
  return `#${((1 << 24) | (channel(16) << 16) | (channel(8) << 8) | channel(0)).toString(16).slice(1)}`;
}

function copyOf(src: HTMLCanvasElement, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = src.width;
  canvas.height = src.height;
  paint(canvas.getContext("2d")!);
  return canvas;
}

const silhouettes = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();

/** The sprite's shape in one solid colour, for hit flashes and rim glows. */
export function silhouette(src: HTMLCanvasElement, color: string) {
  let byColor = silhouettes.get(src);
  if (!byColor) silhouettes.set(src, (byColor = new Map()));
  let out = byColor.get(color);
  if (!out) {
    out = copyOf(src, (ctx) => {
      ctx.drawImage(src, 0, 0);
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, src.width, src.height);
    });
    byColor.set(color, out);
  }
  return out;
}

const mirrors = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

export function flipped(src: HTMLCanvasElement) {
  let out = mirrors.get(src);
  if (!out) {
    out = copyOf(src, (ctx) => {
      ctx.translate(src.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(src, 0, 0);
    });
    mirrors.set(src, out);
  }
  return out;
}
