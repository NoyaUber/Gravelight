import { CLASSES } from "../game/classes";
import type { Game, Snapshot } from "../game/game";
import { STATS, STAT_MAX, defenseFactor, type StatId } from "../game/skills";
import { WEAPONS } from "../game/weapons";
import { cn } from "../utils/cn";
import { Button, Overlay, PixelIcon } from "./bits";

/** What a stat is doing for the hero right now. */
function effect(id: StatId, value: number) {
  if (!value) return STATS.find((s) => s.id === id)!.text;
  if (id === "def") return `Take ${Math.round((1 - defenseFactor(value)) * 100)}% less damage`;
  if (id === "str") return `+${value * 4}% weapon and skill damage`;
  if (id === "vit") return `+${value * 8} max health`;
  if (id === "agi") return `+${Math.round(value * 1.5)}% attack speed, +${(value * 0.8).toFixed(0)}% double hits`;
  return `+${value * 3} max mana, +${value * 4}% skill damage`;
}

/** Status points raise the five stats. Skills are bought separately, in the tree. */
export function StatusScreen({ game, s }: { game: Game; s: Snapshot }) {
  const def = CLASSES[s.cls];
  const spent = Object.values(s.stats).some(Boolean);

  return (
    <Overlay label="Status" className="bg-pit/95">
      <div className="mx-auto w-full max-w-4xl">
        <div className="mb-2 flex items-center gap-3 roomy:mb-6 roomy:gap-5">
          <h2 className="font-display text-4xl leading-none text-gold roomy:text-6xl roomy:leading-none">Status</h2>
          <p aria-live="polite" className="flex-1 text-xl leading-none roomy:text-3xl roomy:leading-none">
            <span className={s.points ? "text-gold" : "text-ash"}>{s.points} status {s.points === 1 ? "point" : "points"}</span>
          </p>
          <Button className="px-3" disabled={!spent} onClick={game.resetStats}>
            Reset
          </Button>
          <Button kind="primary" data-main="" onClick={game.closeStatus}>
            Done
          </Button>
        </div>

        <div className="grid grid-cols-[3fr_2fr] gap-4 roomy:gap-10">
          <ul className="flex flex-col gap-1.5 roomy:gap-3">
            {STATS.map((stat) => {
              const value = s.stats[stat.id];
              const full = value >= STAT_MAX;
              const off = full || s.points < 1;
              return (
                <li key={stat.id} className="flex items-center gap-2 bg-slate py-1 pr-1 pl-2 roomy:gap-3 roomy:py-2">
                  <span className="grid w-7 shrink-0 place-items-center roomy:w-10">
                    <PixelIcon name={stat.icon} scale={2} className="roomy:scale-150" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xl leading-none roomy:text-3xl roomy:leading-none">
                      {stat.name} <span className="text-gold tabular-nums">{value}</span>
                    </span>
                    <span className="mt-0.5 block text-base leading-[0.95] text-ash roomy:mt-1 roomy:text-xl roomy:leading-none">{effect(stat.id, value)}</span>
                  </span>
                  <button
                    type="button"
                    aria-label={`Raise ${stat.name}`}
                    disabled={off}
                    onClick={() => game.spendStat(stat.id)}
                    className={cn(
                      "h-11 w-16 shrink-0 cursor-pointer border-b-4 text-3xl leading-none disabled:cursor-default roomy:h-14 roomy:w-20",
                      off ? "border-ink bg-ink/50 text-ash/50" : "border-brass bg-gold text-ink hover:brightness-110",
                    )}
                  >
                    {full ? "✓" : "+"}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-col gap-2 roomy:gap-4">
            <div>
              <h3 className="text-2xl leading-none roomy:text-4xl roomy:leading-none">
                {s.profile.name}, <span className="text-gold">{def.name}</span>
              </h3>
              <p className="mt-1 text-lg leading-none text-ash roomy:text-2xl roomy:leading-none">
                Level {s.level}. {def.weapon ? WEAPONS[def.weapon].name : s.loadout.map((w) => WEAPONS[w].name).join(" and ")}
              </p>
              <p className="mt-2 text-lg leading-none text-balance roomy:text-2xl roomy:leading-none">{def.passive}.</p>
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xl leading-none roomy:text-2xl roomy:leading-none">
              <dt className="text-ash">Health</dt>
              <dd>{s.hp} of {s.maxHp}</dd>
              <dt className="text-ash">Mana</dt>
              <dd>{s.mp} of {s.maxMp}</dd>
              <dt className="text-ash">Weapon</dt>
              <dd>+{s.weapon}</dd>
              <dt className="text-ash">Armor</dt>
              <dd>+{s.armor}</dd>
            </dl>
            <Button className="mt-auto w-full text-center" onClick={game.openTree}>
              Skill tree{s.sp > 0 && <span className="text-gold"> +{s.sp}</span>}
              <span className="mt-0.5 block text-base leading-none text-ash">Uses skill points, not these</span>
            </Button>
          </div>
        </div>
      </div>
    </Overlay>
  );
}
