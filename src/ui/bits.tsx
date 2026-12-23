import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { sprite } from "../art/items";
import { cn } from "../utils/cn";

const iconCache = new Map<string, { src: string; w: number; h: number }>();

function loadIcon(name: string) {
  let icon = iconCache.get(name);
  if (!icon) {
    const art = sprite(name);
    icon = { src: art.toDataURL(), w: art.width, h: art.height };
    iconCache.set(name, icon);
  }
  return icon;
}

/** A sprite from the game's own sheet, always scaled by whole pixels. */
export function PixelIcon({ name, scale = 3, className }: { name: string; scale?: number; className?: string }) {
  const icon = loadIcon(name);
  return (
    <img
      src={icon.src}
      alt=""
      draggable={false}
      width={icon.w * scale}
      height={icon.h * scale}
      className={cn("pixelated pointer-events-none max-w-none shrink-0 select-none", className)}
    />
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  kind?: "primary" | "plain";
}

export function Button({ kind = "plain", className, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      className={cn(
        "min-h-11 cursor-pointer border-b-4 px-4 pt-1.5 pb-1 text-left text-xl leading-none transition-[filter,transform] active:translate-y-0.5",
        "roomy:min-h-12 roomy:px-5 roomy:pt-2 roomy:text-2xl roomy:leading-none",
        kind === "primary"
          ? "border-brass bg-gold text-ink hover:brightness-110"
          : "border-ink bg-slate text-bone hover:brightness-130",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Meter({ value, max, color, back, label, className }: {
  value: number;
  max: number;
  color: string;
  back: string;
  label: string;
  className?: string;
}) {
  const share = Math.max(0, Math.min(1, value / max));
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      className={cn("border-2 border-ink", className)}
      style={{ background: back }}
    >
      <div
        className="h-full border-t-2 border-white/25 transition-[width] duration-100"
        style={{ width: `${share * 100}%`, background: color }}
      />
    </div>
  );
}

/** Full-screen layer for menus. Moves focus to its main action when it opens. */
export function Overlay({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const main = ref.current?.querySelector<HTMLElement>("[data-main]");
    (main ?? ref.current)?.focus({ preventScroll: true });
  }, []);
  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      className={cn(
        "anim-fade absolute inset-0 z-20 flex flex-col items-center overflow-y-auto outline-none",
        "pt-[max(0.75rem,var(--safe-top))] pr-[max(1rem,var(--safe-right))]",
        "pb-[max(0.75rem,var(--safe-bottom))] pl-[max(1rem,var(--safe-left))]",
        className,
      )}
    >
      <div className="m-auto w-full">{children}</div>
    </div>
  );
}

export const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
export const formatScore = (n: number) => n.toLocaleString("en-US");
