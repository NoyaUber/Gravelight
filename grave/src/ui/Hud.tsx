import type { Game, Snapshot } from "../game/game";
import { WEAPONS } from "../game/weapons";
import { cn } from "../utils/cn";
import { Meter, PixelIcon, formatScore } from "./bits";

const TONES = { good: "text-bone", warn: "text-[#ff8a7a]", gold: "text-gold" } as const;

export function Hud({ game, s, touch, hidden }: { game: Game; s: Snapshot; touch: boolean; hidden: boolean }) {
  const low = s.hp / s.maxHp < 0.3;
  return (
    <div
      inert={hidden}
      className={cn(
        "pointer-events-none absolute inset-0 z-10 select-none",
        // Menus cover the view, and bars showing through them only add noise.
        hidden && "invisible",
        "pt-[var(--safe-top)] pr-[var(--safe-right)] pb-[var(--safe-bottom)] pl-[var(--safe-left)]",
      )}
    >
      {/* Danger is felt at the edges of the screen, not just read off a bar. */}
      {low && s.hp > 0 && <div className="absolute inset-0 shadow-[inset_0_0_90px_10px_rgba(207,59,64,0.5)]" />}

      <Meter
        label="Experience"
        value={s.xp}
        max={s.xpNeed}
        color="var(--color-gold)"
        back="var(--color-slate)"
        className="h-2.5 border-x-0 border-t-0 roomy:h-3"
      />

      <div className="flex items-start justify-between gap-3 px-3 pt-1.5 roomy:px-4 roomy:pt-3">
        <div className="min-w-0">
          <div key={s.level} className="anim-pop hud-text flex origin-left items-baseline gap-2.5 leading-none">
            <span className="font-display text-3xl leading-[0.8] text-gold roomy:text-5xl roomy:leading-[0.8]">{s.profile.name}</span>
            <span className="text-xl leading-none roomy:text-2xl">Level {s.level}</span>
          </div>

          {/* Health and mana are the button into Status: it lives where the thumb already is. */}
          <button
            type="button"
            onClick={game.openStatus}
            aria-label={`Status. ${s.hp} of ${s.maxHp} health, ${s.mp} of ${s.maxMp} mana`}
            className="pointer-events-auto mt-1 w-44 py-1 text-left hover:brightness-110 roomy:mt-2 roomy:w-64"
          >
            <span className="relative block">
              <Meter label="Health" value={s.hp} max={s.maxHp} color="var(--color-blood)" back="var(--color-wine)" className="h-6 roomy:h-7" />
              <span className="hud-text absolute inset-0 flex items-center justify-center text-lg leading-none roomy:text-xl">
                {s.hp}/{s.maxHp}
              </span>
            </span>
            <Meter label="Mana" value={s.mp} max={s.maxMp} color="var(--color-frost)" back="var(--color-deep)" className="mt-1 h-3.5 roomy:h-4" />
            <span className="mt-1 flex items-center gap-1.5 text-lg leading-none text-ash roomy:text-xl roomy:leading-none">
              <PixelIcon name="status" scale={1} />
              Status
              {s.points > 0 && <span className="text-gold">+{s.points}</span>}
            </span>
          </button>

          <div className="hud-text mt-1.5 flex items-center gap-4 text-lg leading-none roomy:mt-2 roomy:text-2xl roomy:leading-none">
            <span className="flex items-center gap-1.5" title="Weapons">
              <PixelIcon name="sword" scale={2} />+{s.weapon}
            </span>
            <span className="flex items-center gap-1.5" title="Armor">
              <PixelIcon name="shield" scale={2} />+{s.armor}
            </span>
          </div>
          <div className="hud-text mt-1.5 max-w-52 text-lg leading-[0.95] roomy:mt-2 roomy:max-w-none roomy:text-2xl roomy:leading-none">
            <span className="text-ash">Floor {s.floor}.</span> {s.goal}
          </div>
        </div>

        <div className="flex shrink-0 items-start gap-3 roomy:flex-col roomy:items-end roomy:gap-1">
          <canvas
            ref={(el) => {
              game.setMinimap(el);
              return () => game.setMinimap(null);
            }}
            aria-hidden="true"
            className="pixelated w-24 bg-ink/60 roomy:order-last roomy:w-36"
          />
          <div className="flex items-start gap-3">
            <div className="hud-text text-right leading-none">
              <div className="text-2xl leading-[0.85] tabular-nums roomy:text-4xl roomy:leading-[0.85]">{formatScore(s.score)}</div>
              <div className="mt-1 text-lg leading-none text-ash roomy:text-xl roomy:leading-none">
                Best {formatScore(Math.max(s.best, s.score))}
              </div>
              <div className="mt-1 h-8">
                {s.multiplier > 1 && (
                  <>
                    <span key={s.multiplier} className="anim-pop inline-block text-2xl text-gold roomy:text-3xl">
                      ×{s.multiplier}
                    </span>
                    <div className="ml-auto h-1.5 w-16 bg-ink">
                      <div className="h-full bg-gold" style={{ width: `${s.comboLeft * 100}%` }} />
                    </div>
                  </>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={game.pause}
              aria-label="Pause"
              className="notch pointer-events-auto grid size-12 cursor-pointer place-items-center bg-ink/85 hover:bg-slate"
            >
              <span className="flex gap-1.5">
                <span className="h-4 w-1.5 bg-bone" />
                <span className="h-4 w-1.5 bg-bone" />
              </span>
            </button>
          </div>
        </div>
      </div>

      {s.bossName && (
        <div
          className={cn(
            "absolute w-44 -translate-x-1/2 text-center roomy:w-104",
            // On a phone the top is busy, so the bar sits between the two thumbs.
            touch ? "bottom-17 left-[min(45%,calc(100%_-_440px))] roomy:top-6 roomy:bottom-auto roomy:left-1/2" : "top-3 left-1/2 roomy:top-6",
          )}
        >
          <div className="hud-text font-display text-2xl leading-none roomy:text-4xl roomy:leading-none">{s.bossName}</div>
          <Meter
            label={`${s.bossName} health`}
            value={Math.round(s.bossHp * 100)}
            max={100}
            color="var(--color-blood)"
            back="var(--color-ink)"
            className="mt-1 h-3 roomy:h-4"
          />
        </div>
      )}

      <div aria-live="polite" className="absolute inset-x-4 top-[30%] text-center roomy:top-[27%]">
        {s.toast && (
          <div key={s.toast.id} className={cn("anim-toast hud-text text-2xl leading-none roomy:text-3xl roomy:leading-none", TONES[s.toast.tone])}>
            {s.toast.text}
          </div>
        )}
      </div>

      {!touch && <ActionBar game={game} s={s} />}
    </div>
  );
}

function ActionBar({ game, s }: { game: Game; s: Snapshot }) {
  const weapons = s.cls === "wanderer" ? s.loadout : [s.loadout[0]];
  const slots = [
    ...weapons.map((id, i) => ({ key: `weapon${i}`, icon: id as string, name: WEAPONS[id].name, keys: i === s.slot ? "Space" : "R", ready: true, active: i === s.slot, wait: 0, open: undefined as (() => void) | undefined })),
    ...s.buttons.flatMap((b, i) => (b ? [{ key: `skill${i}`, icon: b.icon, name: b.name, keys: `${i + 1}`, ready: b.ready, active: false, wait: b.wait, open: undefined }] : [])),
    { key: "bolt", icon: "bolt", name: "Firebolt", keys: "E", ready: s.canBolt, active: false, wait: 0, open: undefined },
    { key: "dash", icon: "dash", name: "Dash", keys: "Shift", ready: s.dashReady >= 1, active: false, wait: 0, open: undefined },
    { key: "potion", icon: "potion", name: `Potion ×${s.potions}`, keys: "Q", ready: s.potions > 0, active: false, wait: 0, open: undefined },
    { key: "save", icon: "key", name: "Save", keys: "F5", ready: true, active: false, wait: 0, open: game.quickSave },
    { key: "status", icon: "status", name: s.points ? `Status +${s.points}` : "Status", keys: "C", ready: true, active: s.points > 0, wait: 0, open: game.openStatus },
    { key: "tree", icon: "tree", name: s.sp ? `Skills +${s.sp}` : "Skills", keys: "T", ready: true, active: s.sp > 0, wait: 0, open: game.openTree },
  ];
  return (
    <div className="absolute inset-x-0 bottom-0 flex items-end justify-center gap-2 bg-linear-to-t from-pit/90 to-transparent px-3 pt-6 pb-2 roomy:gap-3 roomy:pb-4">
      {slots.map((slot) => {
        const skill = slot.key.startsWith("skill");
        const weapon = slot.key.startsWith("weapon");
        const body = (
          <>
            <span className={cn("relative grid place-items-center", weapon ? "w-11" : skill || slot.open ? "w-9" : "w-7")}>
              <PixelIcon name={slot.icon} scale={skill || weapon || slot.open ? 2 : 3} className={skill && !slot.ready ? "opacity-60 grayscale" : undefined} />
              {slot.wait > 0 && <span className="absolute inset-x-0 top-0 bg-ink/75" style={{ height: `${slot.wait * 100}%` }} />}
            </span>
            <span>
              <span className={cn("hidden max-w-22 wide:block", slot.active && "text-gold")}>{slot.name}</span>
              <span className="block text-ash">{slot.keys}</span>
            </span>
          </>
        );
        const look = cn(
          "hud-text flex min-h-11 items-center gap-2 border-b-4 border-transparent px-1 pb-1 text-lg leading-[0.9] roomy:text-xl roomy:leading-[0.85]",
          slot.active && "border-gold",
          !slot.ready && !skill && "opacity-45",
        );
        // Status, Skills and Save are real buttons: the menu doors on the desktop too.
        return slot.open ? (
          <button
            key={slot.key}
            type="button"
            onClick={slot.open}
            aria-label={
              slot.key === "status" ? (s.points ? `Status, ${s.points} points to spend` : "Status")
              : slot.key === "tree" ? (s.sp ? `Skill tree, ${s.sp} points to spend` : "Skill tree")
              : "Save the run now"
            }
            className={cn(look, "pointer-events-auto cursor-pointer text-left hover:brightness-125")}
          >
            {body}
          </button>
        ) : (
          <div key={slot.key} className={look}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
