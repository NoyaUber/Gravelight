/**
 * The game is always landscape. It draws into a "stage" that is fitted to the
 * window: turned a quarter when a phone is held upright, letterboxed in a tall
 * desktop window, and scaled down on very small screens.
 */

import { useEffect, useState, type CSSProperties } from "react";

export interface Stage {
  /** Size of the landscape surface, in CSS pixels before scaling. */
  width: number;
  height: number;
  scale: number;
  left: number;
  top: number;
  rotated: boolean;
}

const MIN_WIDTH = 640;
const MIN_HEIGHT = 360;

export const isCoarse = () => window.matchMedia("(pointer: coarse)").matches;

export function measureStage(): Stage {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const tall = h > w;
  const rotated = tall && isCoarse();
  const boxW = rotated ? h : w;
  const boxH = rotated ? w : tall ? Math.round(w * 0.62) : h;
  const scale = Math.min(1, boxW / MIN_WIDTH, boxH / MIN_HEIGHT) || 1;
  return {
    width: Math.round(boxW / scale),
    height: Math.round(boxH / scale),
    scale,
    left: rotated ? w : 0,
    top: !rotated && tall ? Math.round((h - boxH) / 2) : 0,
    rotated,
  };
}

let current: Stage | null = null;

/** Converts a point on the screen into stage coordinates, undoing any rotation. */
export function toStage(clientX: number, clientY: number) {
  const s = current ?? measureStage();
  return s.rotated
    ? { x: (clientY - s.top) / s.scale, y: (s.left - clientX) / s.scale }
    : { x: (clientX - s.left) / s.scale, y: (clientY - s.top) / s.scale };
}

export function stageStyle(s: Stage): CSSProperties {
  const inset = (side: string) => `env(safe-area-inset-${side})`;
  return {
    position: "absolute",
    left: s.left,
    top: s.top,
    width: s.width,
    height: s.height,
    transformOrigin: "0 0",
    transform: `${s.rotated ? "rotate(90deg) " : ""}scale(${s.scale})`,
    // Notches stay where the hardware is, so the insets turn with the stage.
    "--safe-top": inset(s.rotated ? "right" : "top"),
    "--safe-right": inset(s.rotated ? "bottom" : "right"),
    "--safe-bottom": inset(s.rotated ? "left" : "bottom"),
    "--safe-left": inset(s.rotated ? "top" : "left"),
  } as CSSProperties;
}

export function useStage() {
  const [stage, setStage] = useState(() => (current = measureStage()));
  useEffect(() => {
    const update = () => {
      // The on-screen keyboard resizes the window; do not reflow while somebody is typing.
      if (document.activeElement instanceof HTMLInputElement) return;
      const next = measureStage();
      current = next;
      setStage((prev) => ((Object.keys(next) as Array<keyof Stage>).some((k) => next[k] !== prev[k]) ? next : prev));
    };
    const later = () => window.setTimeout(update, 250);
    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", later);
    window.addEventListener("focusout", later);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", later);
      window.removeEventListener("focusout", later);
    };
  }, []);
  return stage;
}

/** Where browsers allow it, fill the screen and hold it in landscape. */
export function goFullscreen() {
  const root = document.documentElement;
  if (!isCoarse() || !root.requestFullscreen || document.fullscreenElement) return;
  root
    .requestFullscreen({ navigationUI: "hide" })
    .then(() => (screen.orientation as ScreenOrientation & { lock?: (to: string) => Promise<void> }).lock?.("landscape"))
    .catch(() => undefined);
}
