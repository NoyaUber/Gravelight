import { useState } from "react";
import { WEAPONS, WEAPON_IDS, type WeaponId } from "../game/weapons";
import type { Loadout } from "../game/world";
import { cn } from "../utils/cn";
import { PixelIcon } from "./bits";

const RATINGS = ["Power", "Speed", "Reach"];

/** Two slots and six weapons: choose a slot, then tap what should go in it. */
export function WeaponPicker({ loadout, onPick }: { loadout: Loadout; onPick: (slot: 0 | 1, id: WeaponId) => void }) {
  const [slot, setSlot] = useState<0 | 1>(0);
  const chosen = WEAPONS[loadout[slot]];
  return (
    <div>
      <div className="flex gap-2">
        {([0, 1] as const).map((i) => (
          <button
            key={i}
            type="button"
            aria-pressed={slot === i}
            onClick={() => setSlot(i)}
            className={cn(
              "flex h-11 flex-1 cursor-pointer items-center gap-2.5 border-b-4 px-3 text-left text-xl leading-none",
              slot === i ? "border-gold bg-[#3a3349]" : "border-ink bg-slate hover:brightness-125",
            )}
          >
            <span className="grid w-7 place-items-center">
              <PixelIcon name={loadout[i]} scale={1} />
            </span>
            <span className="min-w-0 truncate">
              <span className="text-ash">{i ? "Second" : "Main"}</span> {WEAPONS[loadout[i]].name}
            </span>
          </button>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-3 gap-1.5 roomy:mt-2 roomy:gap-2">
        {WEAPON_IDS.map((id) => {
          const def = WEAPONS[id];
          const carried = loadout.indexOf(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={carried >= 0}
              onClick={() => onPick(slot, id)}
              className={cn(
                "relative flex min-h-16 cursor-pointer flex-col items-center justify-center gap-0.5 border-2 px-1 py-0.5 leading-none roomy:min-h-28 roomy:gap-1 roomy:py-1.5",
                carried === slot ? "border-gold bg-[#3a3349]" : carried >= 0 ? "border-brass bg-slate" : "border-transparent bg-slate hover:brightness-125",
              )}
            >
              <span className="grid h-6 place-items-center roomy:h-11">
                <PixelIcon name={id} scale={1} className="scale-150 roomy:scale-[2.6]" />
              </span>
              <span className="text-lg leading-none roomy:text-2xl roomy:leading-none">{def.name}</span>
              <span className="flex gap-2 text-ash" aria-label={RATINGS.map((r, i) => `${r} ${def.rating[i]} of 5`).join(", ")}>
                {def.rating.map((value, i) => (
                  <span key={RATINGS[i]} aria-hidden="true" className="flex items-center gap-px" title={RATINGS[i]}>
                    <span className="mr-0.5 text-sm leading-none">{RATINGS[i][0]}</span>
                    {Array.from({ length: 5 }, (_, n) => (
                      <span key={n} className={cn("h-2 w-0.75", n < value ? "bg-gold" : "bg-ink")} />
                    ))}
                  </span>
                ))}
              </span>
              {carried >= 0 && (
                <span className="absolute top-0.5 right-1 text-base leading-none text-gold">{carried ? "2nd" : "Main"}</span>
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 min-h-9 text-lg leading-none text-balance roomy:mt-2 roomy:min-h-12 roomy:text-2xl roomy:leading-none">
        <span className="text-gold">{chosen.name}.</span> {chosen.text}
      </p>
    </div>
  );
}
