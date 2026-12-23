import { useMemo, useRef, type KeyboardEvent, type ReactNode } from "react";
import { heroSprites, type HeroLook } from "../art/hero";
import { BOONS, FINAL_FLOOR, FLOORS_PER_DUNGEON, isBossFloor, themeFor } from "../game/config";
import type { Game, Snapshot } from "../game/game";
import { POINTS_PER_LEVEL } from "../game/skills";
import { cn } from "../utils/cn";
import { Button, Overlay, PixelIcon, formatScore, formatTime } from "./bits";
import { goFullscreen } from "./stage";
import { WeaponPicker } from "./WeaponPicker";

interface Props {
  game: Game;
  s: Snapshot;
}

const KEYBOARD: Array<[string, string]> = [
  ["Move", "WASD or arrows"],
  ["Attack", "Space, or click"],
  ["Skills", "1, 2, 3, and 4"],
  ["Swap weapon", "R (Wanderer)"],
  ["Status", "C"],
  ["Skill tree", "T"],
  ["Firebolt", "E, or right-click"],
  ["Dash", "Shift"],
  ["Potion", "Q"],
  ["Pause", "Esc"],
];

const TOUCH: Array<[string, string]> = [
  ["Move", "Drag on the left side"],
  ["Attack", "Hold the big button"],
  ["Skills", "Tap the skill icons"],
  ["Swap weapon", "Top right button"],
  ["Status", "Bottom buttons"],
  ["Firebolt", "Tap the flame"],
  ["Dash", "Tap the arrow"],
  ["Potion", "Tap the bottle"],
];

function Controls({ touch, className }: { touch: boolean; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-lg leading-none roomy:gap-y-1 roomy:text-2xl roomy:leading-none", className)}>
      {(touch ? TOUCH : KEYBOARD).map(([what, how]) => (
        <div key={what} className="contents">
          <dt className="text-ash">{what}</dt>
          <dd>{how}</dd>
        </div>
      ))}
    </dl>
  );
}

function Toggles({ game, s }: Props) {
  return (
    <div className="flex gap-2 roomy:gap-3">
      <Button className="flex-1 px-2 text-center" onClick={game.toggleMute}>
        Sound {s.muted ? "off" : "on"}
      </Button>
      <Button className="flex-[1.4] px-2 text-center" onClick={game.toggleShake}>
        Screen shake {s.shake ? "on" : "off"}
      </Button>
    </div>
  );
}

export function TitleScreen({ game, s, touch }: Props & { touch: boolean }) {
  return (
    <div className="absolute inset-0 z-20 overflow-y-auto">
      <div
        className={cn(
          "flex min-h-full flex-col justify-between gap-3",
          "pt-[max(1rem,var(--safe-top))] pr-[max(1.25rem,var(--safe-right))]",
          "pb-[max(0.75rem,var(--safe-bottom))] pl-[max(1.25rem,var(--safe-left))]",
          "roomy:p-12",
        )}
      >
        <header className="w-[50%]">
          <h1 className="hud-text font-display text-[10cqw] leading-[0.8] text-gold">Gravelight</h1>
          <p className="hud-text mt-2 max-w-[19em] text-xl leading-none text-balance roomy:mt-5 roomy:text-3xl roomy:leading-[1.05]">
            Choose one of seven heroes, grow a skill tree, and fight down through thirty floors.
          </p>
        </header>

        <div className="flex items-end justify-between gap-6">
          <div className="flex w-full max-w-72 flex-col gap-2 roomy:max-w-sm roomy:gap-3">
            {s.saved && (
              <Button
                kind="primary"
                onClick={() => {
                  goFullscreen();
                  game.continueRun();
                }}
              >
                Continue
                <span className="mt-0.5 block text-lg leading-none opacity-75 roomy:text-xl roomy:leading-none">
                  Floor {s.saved.floor}, level {s.saved.level}, {formatScore(s.saved.score)} points
                </span>
              </Button>
            )}
            <Button kind={s.saved ? "plain" : "primary"} onClick={() => game.openCreator("new")}>
              New adventure
              <span className="mt-0.5 block text-lg leading-none opacity-75 roomy:text-xl roomy:leading-none">
                Choose your look and weapons
              </span>
            </Button>
            <Toggles game={game} s={s} />
          </div>
          <div className="hud-text hidden roomy:block">
            {s.best > 0 && <p className="mb-3 text-2xl leading-none text-gold">Best score {formatScore(s.best)}</p>}
            <Controls touch={touch} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** The whole descent at a glance: one step per floor, coloured by dungeon, bosses edged in red. */
function Descent({ floor, look }: { floor: number; look: HeroLook }) {
  const at = (floor - 1) % FINAL_FLOOR;
  const height = (i: number) => (FINAL_FLOOR - i) * 2 + 4;
  const hero = useMemo(() => heroSprites(look).walk.right[0].toDataURL(), [look]);
  return (
    <span aria-hidden="true" className="relative flex items-end justify-center [--u:2px] roomy:[--u:3px]">
      {Array.from({ length: FINAL_FLOOR }, (_, i) => {
        const theme = themeFor(i + 1);
        return (
          <span
            key={i}
            className={cn("relative block", i === at && "z-10")}
            style={{
              width: "calc(var(--u) * 7)",
              height: `calc(var(--u) * ${height(i)})`,
              background: i > at ? `color-mix(in srgb, ${theme.brickDark} 45%, var(--color-pit))` : theme.brickDark,
              borderTop: `calc(var(--u) * 2) solid ${isBossFloor(i + 1) ? "var(--color-blood)" : i > at ? theme.brickDark : theme.brickLight}`,
            }}
          >
            {i === at && (
              <img
                src={hero}
                alt=""
                className="anim-rise pixelated absolute max-w-none"
                style={{ width: "calc(var(--u) * 16)", left: "calc(var(--u) * -4.5)", bottom: `calc(var(--u) * ${height(i) - 1})`, zIndex: 1 }}
              />
            )}
          </span>
        );
      })}
    </span>
  );
}

export function FloorCard({ game, s }: Props) {
  const lap = Math.floor((s.floor - 1) / FINAL_FLOOR);
  return (
    <button
      type="button"
      onClick={game.skipCard}
      className="anim-fade absolute inset-0 z-20 flex cursor-pointer flex-col items-center justify-center bg-pit px-6 text-center"
    >
      {s.bonus > 0 && (
        <span className="anim-rise mb-3 block text-2xl leading-none text-gold roomy:mb-8">
          Floor cleared, +{formatScore(s.bonus)}
          {s.thorough && <span className="mt-1 block text-lg leading-none text-ash">Nothing left alive: bonus raised by half</span>}
        </span>
      )}
      <span className="block font-display text-6xl leading-[0.85] text-bone roomy:text-8xl roomy:leading-[0.85]">
        {s.dungeonName}
        {lap > 0 && <span className="text-gold"> {"I".repeat(Math.min(3, lap + 1))}</span>}
      </span>
      <span className="mt-2 block text-2xl leading-none text-ash roomy:mt-5 roomy:text-3xl">
        Floor {s.floorInDungeon} of {FLOORS_PER_DUNGEON}
      </span>
      <span className="mt-2 block text-xl leading-none text-balance roomy:mt-3 roomy:text-2xl">
        {s.bossFloor ? "Something large is waiting." : s.floorInDungeon === 1 ? s.tagline : "A warden holds the key to the stairs."}
      </span>
      <span className="mt-12 block roomy:mt-24">
        <Descent floor={s.floor} look={s.profile.look} />
      </span>
    </button>
  );
}

export function LevelUpScreen({ game, s }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const steer = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, KeyD: 1, KeyS: 1, ArrowLeft: -1, ArrowUp: -1, KeyA: -1, KeyW: -1 }[e.code];
    if (!step || !list.current) return;
    e.preventDefault();
    const items = [...list.current.querySelectorAll("button")];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(at + step + items.length) % items.length].focus();
  };
  return (
    <Overlay label={`Level ${s.level}. Choose an upgrade.`} className="bg-pit/80">
      <div className="mx-auto w-full max-w-4xl" onKeyDown={steer}>
        <h2 className="text-center font-display text-5xl leading-none text-gold roomy:text-7xl roomy:leading-none">Level {s.level}</h2>
        <p className="mt-1 mb-3 text-center text-xl leading-none roomy:mt-2 roomy:mb-6 roomy:text-3xl">Choose one. You also gain {POINTS_PER_LEVEL} status points and skill points.</p>
        <div ref={list} className="grid grid-cols-3 gap-3 roomy:gap-4">
          {s.offers.map((boon, i) => {
            const rank = s.owned[boon.id] ?? 0;
            return (
              <button
                key={boon.id}
                type="button"
                data-main={i === 0 ? "" : undefined}
                onClick={() => game.chooseBoon(boon.id)}
                style={{ animationDelay: `${i * 60}ms` }}
                className={cn(
                  "anim-rise flex min-h-48 cursor-pointer flex-col items-start gap-2 border-b-4 border-ink bg-slate p-3 text-left",
                  "hover:bg-[#3a3349] focus-visible:bg-[#3a3349] roomy:min-h-72 roomy:gap-4 roomy:p-5",
                )}
              >
                <span className="grid h-11 place-items-center roomy:h-14">
                  <PixelIcon name={boon.icon} scale={boon.icon === "bow" || boon.weapon ? 2 : 3} className="roomy:scale-125" />
                </span>
                <span className="block flex-1">
                  <span className="block text-2xl leading-none text-gold roomy:text-4xl roomy:leading-none">{boon.name}</span>
                  <span className="mt-1.5 block text-lg leading-none roomy:text-2xl roomy:leading-none">{boon.text}</span>
                </span>
                <span className="flex w-full items-center justify-between gap-3 text-lg leading-none text-ash roomy:text-xl">
                  <span>{rank ? `Rank ${rank} of ${boon.max}` : "New"}</span>
                  <kbd className="hidden font-ui text-bone pointer-fine:inline">{i + 1}</kbd>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </Overlay>
  );
}

export function ArmoryScreen({ game, s }: Props) {
  return (
    <Overlay label="Weapon rack" className="bg-pit/92">
      <div className="mx-auto w-full max-w-3xl">
        <div className="mb-2 flex items-center justify-between gap-4 roomy:mb-5">
          <h2 className="font-display text-4xl leading-none text-gold roomy:text-6xl roomy:leading-none">Weapon rack</h2>
          <Button kind="primary" data-main="" onClick={game.closeArmory}>
            Back to the dungeon
          </Button>
        </div>
        <WeaponPicker loadout={s.loadout} onPick={game.equip} />
      </div>
    </Overlay>
  );
}

export function PauseScreen({ game, s, touch }: Props & { touch: boolean }) {
  const owned = BOONS.filter((b) => s.owned[b.id]);
  return (
    <Overlay label="Paused" className="bg-pit/90">
      <div className="mx-auto grid w-full max-w-3xl grid-cols-2 gap-6 roomy:gap-12">
        <div>
          <h2 className="font-display text-5xl leading-none text-gold roomy:text-7xl roomy:leading-none">Paused</h2>
          <div className="mt-3 flex flex-col gap-2 roomy:mt-5 roomy:gap-3">
            <Button kind="primary" data-main="" onClick={game.resume}>
              Resume
            </Button>
            <Toggles game={game} s={s} />
            <div className="flex gap-2 roomy:gap-3">
              <Button className="flex-1 px-1 text-center" onClick={game.openStatus}>
                Status{s.points > 0 && <span className="text-gold"> +{s.points}</span>}
              </Button>
              <Button className="flex-1 px-1 text-center" onClick={game.openTree}>
                Skills{s.sp > 0 && <span className="text-gold"> +{s.sp}</span>}
              </Button>
              <Button className="flex-1 px-1 text-center" onClick={game.openSaves}>
                Saves
              </Button>
              <Button className="flex-1 px-1 text-center" onClick={() => game.openCreator("edit")}>
                Looks
              </Button>
            </div>
            <Button onClick={game.toTitle}>
              Leave to title
              <span className="mt-0.5 block text-lg leading-none text-ash">You will continue from the start of floor {s.floor}</span>
            </Button>
          </div>
        </div>
        <div className="space-y-3 roomy:space-y-6">
          <div>
            <h3 className="mb-1.5 text-2xl leading-none text-gold">Your upgrades</h3>
            {owned.length ? (
              <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-lg leading-none roomy:grid-cols-1 roomy:text-xl">
                {owned.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-2">
                    <span>{b.name}</span>
                    <span className="text-ash">
                      {s.owned[b.id]}/{b.max}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-lg leading-none text-ash">None yet. You choose one at every level.</p>
            )}
          </div>
          <div>
            <h3 className="mb-1.5 text-2xl leading-none text-gold">Controls</h3>
            <Controls touch={touch} />
          </div>
        </div>
      </div>
    </Overlay>
  );
}

/** Shared shape of the two endings: the result on one side, choices on the other. */
function Ending({ s, title, tone, children }: { s: Snapshot; title: string; tone: string; children: ReactNode }) {
  return (
    <Overlay label={title} className="bg-pit/85">
      <div className="mx-auto grid w-full max-w-3xl grid-cols-2 items-center gap-8 roomy:max-w-sm roomy:grid-cols-1 roomy:gap-7">
        <div>
          <h2 className={cn("font-display text-5xl leading-[0.8] roomy:text-7xl roomy:leading-[0.8]", tone)}>{title}</h2>
          <div className="my-3 roomy:my-6">
            <div className="text-6xl leading-[0.8] tabular-nums roomy:text-7xl roomy:leading-[0.8]">{formatScore(s.score)}</div>
            <div className={cn("mt-2 text-2xl leading-none", s.newBest ? "text-gold" : "text-ash")}>
              {s.newBest ? "A new best score" : `Best ${formatScore(s.best)}`}
            </div>
          </div>
          <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-xl leading-none roomy:gap-y-2 roomy:text-2xl roomy:leading-none">
            {(
              [
                ["Floor", s.floor],
                ["Hero level", s.level],
                ["Monsters slain", s.kills],
                ["Longest streak", s.bestCombo],
                ["Time below", formatTime(s.time)],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-ash">{label}</dt>
                <dd className="text-right tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex flex-col gap-3">{children}</div>
      </div>
    </Overlay>
  );
}

export function DeathScreen({ game, s }: Props) {
  return (
    <Ending s={s} title={`${s.profile.name} has fallen`} tone="text-blood">
      <Button
        kind="primary"
        data-main=""
        onClick={() => {
          goFullscreen();
          game.continueRun();
        }}
      >
        Try floor {s.floor} again
        <span className="mt-1 block text-lg leading-none opacity-75">
          Keeps your level. Score drops to {formatScore(s.saved?.score ?? 0)}
        </span>
      </Button>
      <Button onClick={() => game.openCreator("new")}>Start a new run</Button>
      <Button onClick={game.toTitle}>Leave to title</Button>
    </Ending>
  );
}

export function VictoryScreen({ game, s }: Props) {
  return (
    <Ending s={s} title="The Hollow King is dead" tone="text-gold">
      <p className="mb-2 text-2xl leading-none text-balance">Behind the throne, the stairs keep going down.</p>
      <Button kind="primary" data-main="" onClick={game.goDeeper}>
        Keep descending
      </Button>
      <Button onClick={game.toTitle}>Leave to title</Button>
    </Ending>
  );
}
