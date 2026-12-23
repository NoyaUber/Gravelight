import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import type { Game, Snapshot } from "../game/game";
import type { Action } from "../game/input";
import { WEAPONS } from "../game/weapons";
import { cn } from "../utils/cn";
import { PixelIcon } from "./bits";
import { toStage } from "./stage";

const RADIUS = 52;
const SKILL_ACTIONS: Action[] = ["skill1", "skill2", "skill3", "ultimate"];

/** Centre of each button, measured in from the bottom-right corner, and its size. */
const spot = (right: number, bottom: number, size: number): CSSProperties => ({ right: right - size / 2, bottom: bottom - size / 2, width: size, height: size });
const ATTACK = spot(82, 82, 104);
const SKILLS = [spot(188, 62, 76), spot(170, 152, 76), spot(84, 188, 76), spot(172, 244, 84)];
const DASH = spot(272, 52, 64);
const POTION = spot(266, 132, 56);
const BOLT = spot(264, 208, 56);
const SWAP = spot(82, 278, 60);

/** A thumb stick that appears wherever the left thumb lands, plus action buttons. */
export function TouchControls({ game, s }: { game: Game; s: Snapshot }) {
  const zone = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const [stick, setStick] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);

  /** The pointer's position inside the stick area, whichever way the stage is turned. */
  const local = (e: ReactPointerEvent) => {
    const p = toStage(e.clientX, e.clientY);
    return { x: p.x - zone.current!.offsetLeft, y: p.y - zone.current!.offsetTop };
  };

  const down = (e: ReactPointerEvent) => {
    if (pointer.current !== null) return;
    pointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = local(e);
    // Keep the whole ring on screen even when the thumb lands near an edge.
    origin.current = {
      x: Math.max(RADIUS + 8, Math.min(zone.current!.offsetWidth - RADIUS, p.x)),
      y: Math.max(RADIUS, Math.min(zone.current!.offsetHeight - RADIUS - 8, p.y)),
    };
    move(e);
  };

  const move = (e: ReactPointerEvent) => {
    if (e.pointerId !== pointer.current) return;
    const p = local(e);
    let dx = p.x - origin.current.x;
    let dy = p.y - origin.current.y;
    const d = Math.hypot(dx, dy);
    if (d > RADIUS) {
      dx *= RADIUS / d;
      dy *= RADIUS / d;
    }
    setStick({ ...origin.current, dx, dy });
    // Small wobble is ignored; past that, a short push already means full speed.
    const push = Math.min(1, d / (RADIUS * 0.55));
    const length = Math.hypot(dx, dy) || 1;
    if (d < 7) game.input.setStick(0, 0);
    else game.input.setStick((dx / length) * push, (dy / length) * push);
  };

  const up = (e: ReactPointerEvent) => {
    if (e.pointerId !== pointer.current) return;
    pointer.current = null;
    setStick(null);
    game.input.setStick(0, 0);
  };

  const held = s.loadout[s.slot];
  const other = s.loadout[s.slot ? 0 : 1];

  return (
    <div className="touch-surface pointer-events-none absolute inset-0 z-10" onContextMenu={(e) => e.preventDefault()}>
      <div
        ref={zone}
        aria-hidden="true"
        className="pointer-events-auto absolute bottom-0 left-0 h-[62%] w-[40%]"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onLostPointerCapture={up}
      >
        <div
          className="pointer-events-none absolute size-26 -translate-1/2 rounded-full border-4 border-bone/35 bg-ink/35"
          style={stick ? { left: stick.x, top: stick.y } : { left: "calc(7rem + var(--safe-left))", bottom: "calc(0.75rem + var(--safe-bottom))" }}
        >
          <div
            className={cn("absolute top-1/2 left-1/2 size-12 rounded-full bg-bone", stick ? "opacity-90" : "opacity-45")}
            style={{ transform: `translate(calc(-50% + ${stick?.dx ?? 0}px), calc(-50% + ${stick?.dy ?? 0}px))` }}
          />
        </div>
      </div>

      {/* A fan of large buttons around the right thumb, held well in from the edges. */}
      <div className="absolute right-[var(--safe-right)] bottom-[var(--safe-bottom)] h-80 w-80 origin-bottom-right compact:scale-88">
        <Pad game={game} action="attack" label={`Attack with ${WEAPONS[held].name}`} icon={held} scale={held === "spear" ? 3 : 4} style={ATTACK} ready />
        {s.buttons.map((skill, i) =>
          skill ? (
            <Pad
              key={skill.id}
              game={game}
              action={SKILL_ACTIONS[i]}
              label={skill.name}
              icon={skill.icon}
              scale={i === 3 ? 3 : 2.5}
              style={SKILLS[i]}
              className={skill.ultimate && skill.ready ? "border-gold shadow-[0_0_14px_2px_rgba(245,203,92,0.6)]" : undefined}
              ready={skill.ready}
              wait={skill.wait}
              number={i < 3 ? i + 1 : undefined}
            />
          ) : (
            <span key={i} aria-hidden="true" style={SKILLS[i]} className="absolute grid place-items-center rounded-full border-4 border-dashed border-bone/20 bg-ink/30 text-2xl leading-none text-bone/30">
              {i === 3 ? "U" : i + 1}
            </span>
          ),
        )}
        <Pad game={game} action="dash" label="Dash" icon="dash" scale={3} style={DASH} ready={s.dashReady >= 1} />
        <Pad game={game} action="bolt" label="Firebolt" icon="bolt" scale={3} style={BOLT} ready={s.canBolt} />
        <Pad game={game} action="potion" label={`Drink potion, ${s.potions} left`} icon="potion" scale={3} style={POTION} ready={s.potions > 0} count={s.potions} />
        {s.cls === "wanderer" && <Pad game={game} action="swap" label={`Swap to ${WEAPONS[other].name}`} icon={other} scale={2} style={SWAP} ready />}
      </div>

      {/* The two menus sit side by side at the bottom, clear of both thumbs' buttons. */}
      <div className="pointer-events-none absolute bottom-[calc(0.5rem+var(--safe-bottom))] left-[min(45%,calc(100%_-_440px))] flex -translate-x-1/2 gap-2">
        <MenuPill icon="status" name="Status" points={s.points} label="Status" onClick={game.openStatus} />
        <MenuPill icon="tree" name="Skills" points={s.sp} label="Skill tree" onClick={game.openTree} />
        <MenuPill icon="key" name="Save" points={0} label="Save" onClick={game.quickSave} />
      </div>
    </div>
  );
}

function MenuPill({ icon, name, points, label, onClick }: { icon: string; name: string; points: number; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={points ? `${label}, ${points} points to spend` : label}
      className={cn(
        "pointer-events-auto flex h-13 w-24 items-center justify-center gap-1 border-b-4 text-xl leading-none",
        points ? "border-brass bg-gold text-ink" : "border-ink bg-slate text-bone",
      )}
    >
      <PixelIcon name={icon} scale={2} />
      <span>{name}</span>
      {points > 0 && <span className="text-2xl leading-none">{points}</span>}
    </button>
  );
}

function Pad({ game, action, label, icon, scale, style, className, ready, count, number, wait = 0 }: {
  game: Game;
  action: Action;
  label: string;
  icon: string;
  scale: number;
  style: CSSProperties;
  className?: string;
  ready: boolean;
  number?: number;
  count?: number;
  /** Share of the cooldown still to run. */
  wait?: number;
}) {
  const [held, setHeld] = useState(false);
  const set = (on: boolean) => {
    setHeld(on);
    game.input.hold(action, on);
  };
  return (
    <button
      type="button"
      aria-label={label}
      style={style}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        set(true);
      }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onLostPointerCapture={() => set(false)}
      className={cn(
        "touch-surface pointer-events-auto absolute grid place-items-center rounded-full border-4",
        held ? "scale-95 border-gold bg-slate/90" : "border-bone/45 bg-ink/60",
        className,
      )}
    >
      <span className={cn("grid place-items-center", !ready && "opacity-35")}>
        <PixelIcon name={icon} scale={scale} />
      </span>
      {wait > 0 && (
        <span className="absolute inset-0 rounded-full" style={{ background: `conic-gradient(rgba(12,9,18,0.72) ${wait * 360}deg, transparent 0)` }} />
      )}
      {number !== undefined && <span className="hud-text absolute top-0 left-1 text-lg leading-none text-ash">{number}</span>}
      {count !== undefined && <span className="hud-text absolute -right-0.5 -bottom-1 text-2xl leading-none">{count}</span>}
    </button>
  );
}
