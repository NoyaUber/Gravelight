import { CLASSES } from "../game/classes";
import type { Game, Snapshot } from "../game/game";
import { QUICKSAVE_MAX } from "../game/quicksave";
import { cn } from "../utils/cn";
import { Button, Overlay, PixelIcon, formatScore } from "./bits";

const ago = (when: number) => {
  const m = Math.round((Date.now() - when) / 60000);
  return m < 1 ? "Just now" : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)}h ${m % 60}m ago`;
};

/** Three slots you can write mid-run, and continue from on the title screen. */
export function QuickSaves({ game, s }: { game: Game; s: Snapshot }) {
  const slots = Array.from({ length: QUICKSAVE_MAX }, (_, i) => s.quick[i] ?? null);
  return (
    <Overlay label="Quick saves" className="bg-pit/95">
      <div className="mx-auto w-full max-w-3xl">
        <div className="mb-3 flex items-center gap-3 roomy:mb-6 roomy:gap-5">
          <h2 className="font-display text-4xl leading-none text-gold roomy:text-6xl roomy:leading-none">Quick saves</h2>
          <p className="flex-1 text-xl leading-none roomy:text-3xl roomy:leading-none">
            {s.canSave ? <span className="text-gold">Saving is ready</span> : <span className="text-ash">Load a save, then save over it</span>}
          </p>
          <Button kind="primary" data-main="" onClick={game.closeSaves}>
            Done
          </Button>
        </div>

        <ul className="flex flex-col gap-2 roomy:gap-4">
          {slots.map((slot, i) => (
            <li key={i} className="flex items-center gap-2 bg-slate p-2 roomy:gap-4 roomy:p-4">
              <span className="hud-text w-10 shrink-0 text-center font-display text-3xl leading-none text-ash roomy:w-14 roomy:text-5xl">{i + 1}</span>
              {slot ? (
                <>
                  <PixelIcon name={CLASSES[s.cls].weapon ?? s.loadout[0]} scale={3} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xl leading-none roomy:text-3xl roomy:leading-none">
                      Floor {slot.floor} <span className="text-ash">·</span> Level {slot.level} <span className="text-ash">·</span>{" "}
                      <span className="text-gold">{formatScore(slot.score)}</span>
                    </span>
                    <span className="mt-0.5 block text-lg leading-none text-ash roomy:mt-1 roomy:text-2xl roomy:leading-none">{ago(slot.when)}</span>
                  </span>
                  <button
                    type="button"
                    aria-label={`Load save ${i + 1}, floor ${slot.floor}`}
                    onClick={() => game.loadQuickSave(i)}
                    className="h-12 w-21 shrink-0 cursor-pointer border-b-4 border-brass bg-gold text-2xl leading-none text-ink hover:brightness-110 roomy:h-14 roomy:w-28 roomy:text-3xl"
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete save ${i + 1}`}
                    onClick={() => game.deleteQuickSave(i)}
                    className="h-12 w-12 shrink-0 cursor-pointer border-b-4 border-ink bg-[#3a2530] text-2xl leading-none hover:brightness-125 roomy:h-14 roomy:w-14"
                  >
                    ✕
                  </button>
                </>
              ) : (
                <span className="min-w-0 flex-1 text-xl leading-none text-ash roomy:text-2xl roomy:leading-none">
                  {s.canSave ? "Empty slot" : "Empty"}
                </span>
              )}
            </li>
          ))}
        </ul>

        <p className={cn("mt-3 text-lg leading-none roomy:mt-5 roomy:text-2xl roomy:leading-none", s.canSave ? "text-bone" : "text-ash")}>
          Saving also works mid-fight: press <span className="text-gold">Save</span> on the phone, or <span className="text-gold">F5</span> on a keyboard.
        </p>
      </div>
    </Overlay>
  );
}
