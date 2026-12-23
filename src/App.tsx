import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { Game } from "./game/game";
import { Creator } from "./ui/Creator";
import { Hud } from "./ui/Hud";
import { ArmoryScreen, DeathScreen, FloorCard, LevelUpScreen, PauseScreen, TitleScreen, VictoryScreen } from "./ui/Screens";
import { QuickSaves } from "./ui/QuickSaves";
import { SkillTree } from "./ui/SkillTree";
import { StatusScreen } from "./ui/StatusScreen";
import { isCoarse, stageStyle, toStage, useStage } from "./ui/stage";
import { TouchControls } from "./ui/TouchControls";

export default function App() {
  const [game] = useState(() => new Game());
  const s = useSyncExternalStore(game.subscribe, game.getSnapshot);
  const [touch, setTouch] = useState(isCoarse);
  const stage = useStage();
  const canvas = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => game.attach(canvas.current!), [game]);

  useLayoutEffect(() => {
    game.resize(stage.width, stage.height, (window.devicePixelRatio || 1) * stage.scale, touch);
  }, [game, stage, touch]);

  // Hybrid devices can swap at any time, so follow whichever was used last.
  useEffect(() => {
    const onPointer = (e: globalThis.PointerEvent) => setTouch(e.pointerType === "touch");
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!(e.target instanceof HTMLInputElement) && /^(Key[WASD]|Arrow)/.test(e.code)) setTouch(false);
    };
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { game: Game }).game = game;
  }, [game]);

  const mouse = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || s.screen !== "playing") return;
    if (e.type === "pointermove" && !e.buttons) return;
    const p = toStage(e.clientX, e.clientY);
    game.mouseAim(p.x, p.y);
    if (e.type !== "pointerdown") return;
    if (e.button === 0) game.input.hold("attack", true);
    if (e.button === 2) game.input.press("bolt");
  };

  const inRun = s.screen !== "title" && !(s.screen === "creator" && s.creatorMode === "new");
  return (
    <div className="fixed inset-0 overflow-hidden bg-pit">
      <main className="stage overflow-hidden bg-pit" style={stageStyle(stage)}>
        <canvas
          ref={canvas}
          aria-label="Game view"
          className="pixelated touch-surface absolute top-0 left-0 max-w-none"
          onPointerDown={mouse}
          onPointerMove={mouse}
          onPointerUp={() => game.input.hold("attack", false)}
          onPointerLeave={() => game.input.hold("attack", false)}
          onContextMenu={(e) => e.preventDefault()}
        />
        {inRun && s.screen !== "card" && <Hud game={game} s={s} touch={touch} hidden={s.screen !== "playing"} />}
        {touch && s.screen === "playing" && <TouchControls game={game} s={s} />}
        {s.screen === "title" && <TitleScreen game={game} s={s} touch={touch} />}
        {s.screen === "creator" && <Creator game={game} s={s} />}
        {s.screen === "card" && <FloorCard key={s.floor} game={game} s={s} />}
        {s.screen === "levelup" && <LevelUpScreen key={s.offers.map((b) => b.id).join()} game={game} s={s} />}
        {s.screen === "status" && <StatusScreen game={game} s={s} />}
        {s.screen === "tree" && <SkillTree key={s.cls} game={game} s={s} />}
        {s.screen === "saves" && <QuickSaves game={game} s={s} />}
        {s.screen === "armory" && <ArmoryScreen game={game} s={s} />}
        {s.screen === "paused" && <PauseScreen game={game} s={s} touch={touch} />}
        {s.screen === "dead" && <DeathScreen game={game} s={s} />}
        {s.screen === "victory" && <VictoryScreen game={game} s={s} />}
      </main>
      {/* Shown upright, over the turned game, for someone still holding the phone the tall way. */}
      {stage.rotated && s.screen === "title" && (
        <div className="anim-hint pointer-events-none absolute inset-x-6 top-1/2 z-30 -translate-y-1/2 border-b-4 border-brass bg-ink/95 p-4 text-center text-3xl leading-none">
          Turn your phone sideways
        </div>
      )}
    </div>
  );
}
