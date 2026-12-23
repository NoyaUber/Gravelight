/**
 * One input model that both the keyboard and the touch pad write into.
 * Taps are buffered briefly so a press made a moment early still counts.
 */

export type Action = "attack" | "bolt" | "dash" | "potion" | "swap" | "skill1" | "skill2" | "skill3" | "ultimate";

const BUFFER_MS = 140;

const MOVE_KEYS: Record<string, [number, number]> = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

const ACTION_KEYS: Record<string, Action> = {
  Space: "attack",
  KeyJ: "attack",
  KeyE: "bolt",
  KeyK: "bolt",
  ShiftLeft: "dash",
  ShiftRight: "dash",
  KeyL: "dash",
  KeyQ: "potion",
  KeyH: "potion",
  KeyR: "swap",
  KeyF: "swap",
  Digit1: "skill1",
  Digit2: "skill2",
  Digit3: "skill3",
  Digit4: "ultimate",
  KeyU: "skill1",
  KeyI: "skill2",
  KeyO: "skill3",
  KeyV: "ultimate",
};

export class Input {
  private keys = new Set<string>();
  private stick = { x: 0, y: 0 };
  private touchHeld = new Set<Action>();
  private pressedAt = new Map<Action, number>();
  /** Set while the mouse is used to aim, as an offset from the hero in pixels. */
  mouseAim: { x: number; y: number } | null = null;

  /** Returns true when the key belongs to the game and should not scroll the page. */
  keyDown(code: string, repeat: boolean): boolean {
    const action = ACTION_KEYS[code];
    if (!action && !MOVE_KEYS[code]) return false;
    this.keys.add(code);
    if (action && !repeat) {
      this.mouseAim = null;
      this.press(action);
    }
    return true;
  }

  keyUp(code: string) {
    this.keys.delete(code);
  }

  press(action: Action) {
    this.pressedAt.set(action, performance.now());
  }

  hold(action: Action, held: boolean) {
    if (held) {
      this.touchHeld.add(action);
      this.press(action);
    } else {
      this.touchHeld.delete(action);
    }
  }

  setStick(x: number, y: number) {
    this.stick.x = x;
    this.stick.y = y;
  }

  /** Forget everything held, e.g. when a menu opens or the window loses focus. */
  release() {
    this.keys.clear();
    this.touchHeld.clear();
    this.pressedAt.clear();
    this.setStick(0, 0);
    this.mouseAim = null;
  }

  move(): { x: number; y: number } {
    let x = this.stick.x;
    let y = this.stick.y;
    for (const code of this.keys) {
      const dir = MOVE_KEYS[code];
      if (!dir) continue;
      x += dir[0];
      y += dir[1];
    }
    const length = Math.hypot(x, y);
    return length > 1 ? { x: x / length, y: y / length } : { x, y };
  }

  held(action: Action): boolean {
    if (this.touchHeld.has(action)) return true;
    for (const code of this.keys) if (ACTION_KEYS[code] === action) return true;
    return false;
  }

  buffered(action: Action): boolean {
    const at = this.pressedAt.get(action);
    return at !== undefined && performance.now() - at < BUFFER_MS;
  }

  consume(action: Action) {
    this.pressedAt.delete(action);
  }
}
