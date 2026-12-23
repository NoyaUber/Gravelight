import { useEffect, useRef, useState, type ReactNode } from "react";
import { drawFigure, type Swing } from "../art/figure";
import {
  BEARDS, BODIES, CAPES, CLOTH, EYE_COLORS, HAIR_COLORS, HAIR_STYLES, HATS, OUTFITS, SKINS, heroSprites,
  type HeroDir, type HeroLook,
} from "../art/hero";
import { CLASSES, CLASS_IDS } from "../game/classes";
import type { Game, Profile, Snapshot } from "../game/game";
import { treeFor } from "../game/tree";
import { WEAPONS } from "../game/weapons";
import { cn } from "../utils/cn";
import { Button, Overlay, PixelIcon } from "./bits";
import { goFullscreen } from "./stage";
import { WeaponPicker } from "./WeaponPicker";

type Tab = "hero" | "look" | "gear" | "weapons";
const FACINGS: HeroDir[] = ["front", "right", "back", "left"];
const FACING_ANGLE: Record<HeroDir, number> = { front: Math.PI / 2, right: 0, back: -Math.PI / 2, left: Math.PI };
const CLOTH_NAMES = ["Blue", "Red", "Green", "Purple", "Orange", "Teal", "Black", "White", "Gold", "Pink"];

/** The hero on a plinth, walking on the spot and showing off the chosen weapon. */
function Preview({ profile, facing }: { profile: Profile; facing: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const props = useRef({ profile, facing });
  props.current = { profile, facing };

  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const { profile, facing } = props.current;
      const t = now / 1000;
      const dir = FACINGS[facing];
      const weapon = CLASSES[profile.cls].weapon ?? profile.loadout[0];
      const def = WEAPONS[weapon];
      // Every few seconds, a practice swing.
      const beat = t % 2.6;
      const acting = beat > 2;
      const p = (beat - 2) / 0.6;
      const aim = FACING_ANGLE[dir];
      let swing: Swing | null = null;
      if (acting && def.style !== "draw") {
        swing = { p: Math.min(1, p * (def.style === "sweep" ? 1.5 : 1.2)), angle: aim, side: 1, style: def.style, arc: def.arc, reach: Math.min(def.reach, 30) };
      }

      ctx.clearRect(0, 0, 42, 39);
      ctx.fillStyle = "#231d31";
      for (let y = -5; y <= 5; y++) {
        const half = Math.round(17 * Math.sqrt(1 - (y / 5.5) ** 2));
        ctx.fillRect(21 - half, 30 + y, half * 2, 1);
      }
      ctx.fillStyle = "rgba(8,5,14,0.6)";
      ctx.fillRect(15, 28, 12, 3);
      drawFigure(ctx, 21, 25, profile.look, {
        dir,
        walk: acting ? null : Math.floor(t * 6) % 4,
        breath: 0,
        weapon,
        level: 0,
        aim,
        swing,
        draw: acting && def.style === "draw" ? Math.min(1, p * 1.6) : -1,
      });
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={canvas} width={42} height={39} aria-label="Preview of your hero" className="pixelated h-39 w-42 roomy:h-78 roomy:w-84" />;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-10 items-center gap-2 roomy:min-h-14">
      <span className="w-18 shrink-0 text-xl leading-none text-ash roomy:w-24 roomy:text-2xl roomy:leading-none">{label}</span>
      {children}
    </div>
  );
}

function Stepper({ label, names, value, onChange }: { label: string; names: string[]; value: number; onChange: (v: number) => void }) {
  const step = (by: number) => onChange((value + by + names.length) % names.length);
  const arrow = "grid h-9 w-11 cursor-pointer place-items-center bg-slate text-2xl leading-none hover:brightness-130 roomy:h-11";
  return (
    <Row label={label}>
      <button type="button" className={arrow} onClick={() => step(-1)} aria-label={`Previous ${label.toLowerCase()}`}>
        ‹
      </button>
      <span aria-live="polite" className="w-36 text-center text-xl leading-none roomy:w-48 roomy:text-2xl roomy:leading-none">
        {names[value]}
      </span>
      <button type="button" className={arrow} onClick={() => step(1)} aria-label={`Next ${label.toLowerCase()}`}>
        ›
      </button>
    </Row>
  );
}

function Swatches({ label, colors, value, onChange, names }: { label: string; colors: string[]; value: number; onChange: (v: number) => void; names?: string[] }) {
  return (
    <Row label={label}>
      <div className="flex flex-wrap gap-1 roomy:gap-1.5">
        {colors.map((color, i) => (
          <button
            key={color}
            type="button"
            aria-label={`${label} ${names?.[i] ?? i + 1}`}
            aria-pressed={value === i}
            onClick={() => onChange(i)}
            style={{ background: color }}
            className={cn(
              "h-8 w-7.5 cursor-pointer border-2 roomy:h-10 roomy:w-9",
              value === i ? "border-bone outline-2 outline-gold" : "border-ink hover:brightness-125",
            )}
          />
        ))}
      </div>
    </Row>
  );
}

const STATS = ["Health", "Attack", "Speed", "Magic"];

/** Seven heroes to choose from, with what sets the chosen one apart. */
function Roster({ game, profile }: { game: Game; profile: Profile }) {
  const chosen = CLASSES[profile.cls];
  const faces = CLASS_IDS.map((id) => heroSprites({ ...profile.look, ...CLASSES[id].look }).idle.front[0].toDataURL());
  return (
    <>
      <div className="grid grid-cols-4 gap-1.5 roomy:gap-3">
        {CLASS_IDS.map((id, i) => {
          const def = CLASSES[id];
          return (
            <button
              key={id}
              type="button"
              aria-pressed={profile.cls === id}
              onClick={() => game.setClass(id)}
              className={cn(
                "flex h-17 cursor-pointer items-center gap-1 border-2 px-1 text-left leading-none roomy:h-28 roomy:gap-3 roomy:px-3",
                profile.cls === id ? "border-gold bg-[#3a3349]" : "border-transparent bg-slate hover:brightness-125",
              )}
            >
              <img src={faces[i]} alt="" className="pixelated size-12 max-w-none shrink-0 roomy:size-16" />
              <span className="min-w-0">
                <span className={cn("block text-lg leading-none roomy:text-2xl roomy:leading-none", profile.cls === id && "text-gold")}>{def.name}</span>
                <span className="mt-1 flex h-4 items-center gap-1 text-ash">
                  {def.weapon ? <PixelIcon name={def.weapon} scale={1} /> : <span className="text-base leading-none">Any</span>}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 roomy:mt-5 roomy:gap-x-8">
        <div>
          <p className="text-lg leading-none roomy:text-2xl roomy:leading-none">
            <span className="text-gold">{chosen.role}.</span> {chosen.text}
          </p>
          <p className="mt-1 text-lg leading-none text-[#a6f5ff] roomy:mt-2 roomy:text-2xl roomy:leading-none">{chosen.passive}.</p>
          <p className="mt-1.5 flex flex-wrap gap-x-2 text-base leading-none roomy:mt-3 roomy:text-xl">
            <span className="text-ash">Tree:</span>
            {treeFor(profile.cls).map((b) => (
              <span key={b.name} style={{ color: b.color }}>{b.name}</span>
            ))}
          </p>
        </div>
        <dl className="grid h-fit grid-cols-[auto_auto] gap-x-2 gap-y-1 text-base leading-none roomy:text-xl roomy:leading-none">
          {STATS.map((name, i) => (
            <div key={name} className="contents">
              <dt className="text-ash">{name}</dt>
              <dd className="flex items-center gap-0.5" aria-label={`${chosen.rating[i]} of 5`}>
                {Array.from({ length: 5 }, (_, n) => (
                  <span key={n} className={cn("h-2.5 w-1.5", n < chosen.rating[i] ? "bg-gold" : "bg-slate")} />
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  );
}

export function Creator({ game, s }: { game: Game; s: Snapshot }) {
  const editing = s.creatorMode === "edit";
  const [picked, setTab] = useState<Tab>(editing ? "look" : "hero");
  const [facing, setFacing] = useState(0);
  const { profile } = s;
  const { look } = profile;
  const set = (key: keyof HeroLook) => (value: number) => game.editProfile({ look: { ...look, [key]: value } });
  const tabs: Array<[Tab, string]> = editing
    ? [["look", "Face"], ["gear", "Outfit"]]
    : [["hero", "Hero"], ["look", "Face"], ["gear", "Outfit"], ...(profile.cls === "wanderer" ? [["weapons", "Weapons"] as [Tab, string]] : [])];
  // The weapons tab disappears when another hero is chosen.
  const tab: Tab = tabs.some(([id]) => id === picked) ? picked : "hero";

  return (
    <Overlay label={editing ? "Change your appearance" : "Create your hero"} className="bg-pit/95">
      <div className="mx-auto flex w-full max-w-5xl gap-4 roomy:gap-10">
        <div className="flex w-44 shrink-0 flex-col items-center gap-2 roomy:w-84">
          <input
            value={profile.name}
            onChange={(e) => game.editProfile({ name: e.target.value })}
            maxLength={12}
            spellCheck={false}
            autoComplete="off"
            aria-label="Hero name"
            placeholder="Name"
            className="h-11 w-full border-b-4 border-brass bg-slate px-2 text-center font-display text-3xl leading-none text-gold outline-none focus:border-gold"
          />
          <div role="group" aria-label="Body" className="flex w-full gap-2">
            {BODIES.map((name, i) => (
              <button
                key={name}
                type="button"
                aria-pressed={look.body === i}
                onClick={() => game.setBody(i)}
                className={cn(
                  "h-10 flex-1 cursor-pointer border-b-4 text-xl leading-none roomy:h-12 roomy:text-2xl",
                  look.body === i ? "border-gold bg-[#3a3349] text-gold" : "border-ink bg-slate hover:brightness-125",
                )}
              >
                {name}
              </button>
            ))}
          </div>
          <Preview profile={profile} facing={facing} />
          <div className="flex w-full gap-2">
            <Button className="flex-1 px-2 text-center" onClick={() => setFacing((f) => (f + 1) % 4)}>
              Turn
            </Button>
            <Button className="flex-[1.4] px-2 text-center" onClick={game.randomizeHero}>
              Randomise
            </Button>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <div role="tablist" className="flex gap-1">
            {tabs.map(([id, title]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={cn(
                  "h-10 flex-1 cursor-pointer border-b-4 text-2xl leading-none roomy:h-12 roomy:text-3xl roomy:leading-none",
                  tab === id ? "border-gold text-gold" : "border-slate text-ash hover:text-bone",
                )}
              >
                {title}
              </button>
            ))}
          </div>

          <div role="tabpanel" className="min-h-56 flex-1 py-1.5 roomy:min-h-108 roomy:py-4">
            {tab === "hero" && <Roster game={game} profile={profile} />}
            {tab === "look" && (
              <>
                <Swatches label="Skin" colors={SKINS.map((c) => c[0])} value={look.skin} onChange={set("skin")} />
                <Stepper label="Hair" names={HAIR_STYLES} value={look.hair} onChange={set("hair")} />
                <Swatches label="Dye" colors={HAIR_COLORS} value={look.hairColor} onChange={set("hairColor")} />
                <Swatches label="Eyes" colors={EYE_COLORS} value={look.eyes} onChange={set("eyes")} />
                {look.body === 0 && <Stepper label="Beard" names={BEARDS} value={look.beard} onChange={set("beard")} />}
              </>
            )}
            {tab === "gear" && (
              <>
                <Stepper label="Hat" names={HATS} value={look.hat} onChange={set("hat")} />
                <Stepper label="Armor" names={OUTFITS} value={look.outfit} onChange={set("outfit")} />
                <Swatches label="Colour" colors={CLOTH.map((c) => c[0])} names={CLOTH_NAMES} value={look.color} onChange={set("color")} />
                <Swatches label="Trim" colors={CLOTH.map((c) => c[0])} names={CLOTH_NAMES} value={look.trim} onChange={set("trim")} />
                <Stepper label="Cape" names={CAPES} value={look.cape} onChange={set("cape")} />
              </>
            )}
            {tab === "weapons" && !editing && (
              <WeaponPicker
                loadout={profile.loadout}
                onPick={(slot, id) => {
                  const loadout = [...profile.loadout] as Profile["loadout"];
                  if (loadout[1 - slot] === id) loadout[1 - slot] = loadout[slot];
                  loadout[slot] = id;
                  game.editProfile({ loadout });
                }}
              />
            )}
          </div>

          <div className="flex justify-between gap-3">
            <Button onClick={game.leaveCreator} data-main={editing ? "" : undefined}>
              {editing ? "Done" : "Back"}
            </Button>
            {!editing && (
              <Button
                kind="primary"
                data-main=""
                className="flex-1 text-center roomy:max-w-sm"
                onClick={() => {
                  goFullscreen();
                  game.startRun();
                }}
              >
                Enter the dungeon
              </Button>
            )}
          </div>
        </div>
      </div>
    </Overlay>
  );
}
