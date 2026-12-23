import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { heroSprites } from "../art/hero";
import { ABILITIES } from "../game/abilities";
import { CLASSES } from "../game/classes";
import type { Game, Snapshot } from "../game/game";
import { describeMods } from "../game/mods";
import { PARENTS, nodeLock, treeFor, type Branch, type NodeKey, type TreeNode } from "../game/tree";
import { cn } from "../utils/cn";
import { Button, Overlay, PixelIcon } from "./bits";
import { toStage } from "./stage";

/** Where each node sits: distance out along its branch, and offset to the side. */
const PLACE: Record<NodeKey, [number, number]> = {
  a: [115, 0], s: [205, 0], l: [290, -54], r: [290, 54], u: [385, 0], x: [478, -50], y: [478, 50],
};
const SIZE: Record<NodeKey, number> = { a: 54, s: 66, l: 54, r: 54, u: 80, x: 58, y: 58 };
/** The wheel is stretched sideways to suit a landscape screen. */
const STRETCH = 1.28;
const MIN_ZOOM = 0.25;
/** How far out the branch names sit. */
const LABEL = 555;
const MAX_ZOOM = 1.5;

function point(branch: number, count: number, distance: number, side: number) {
  const a = -Math.PI / 2 + (branch / count) * Math.PI * 2;
  return {
    x: (Math.cos(a) * distance - Math.sin(a) * side) * STRETCH,
    y: Math.sin(a) * distance + Math.cos(a) * side,
  };
}

/** Position inside an element, whichever way the stage is turned. */
function within(el: HTMLElement, clientX: number, clientY: number) {
  const p = toStage(clientX, clientY);
  let x = p.x - el.offsetWidth / 2;
  let y = p.y - el.offsetHeight / 2;
  for (let n: HTMLElement | null = el; n && !n.classList.contains("stage"); n = n.offsetParent as HTMLElement | null) {
    x -= n.offsetLeft;
    y -= n.offsetTop;
  }
  return { x, y };
}

interface View {
  x: number;
  y: number;
  z: number;
}

export function SkillTree({ game, s }: { game: Game; s: Snapshot }) {
  const tree = treeFor(s.cls);
  const [view, setView] = useState<View>({ x: 0, y: 0, z: 0.62 });
  const [picked, setPicked] = useState<string>(() => tree[0].nodes[0].id);
  const area = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const travel = useRef(0);
  const hero = useMemo(() => heroSprites(s.profile.look).idle.front[0].toDataURL(), [s.profile.look]);
  const node = tree.flatMap((b) => b.nodes).find((n) => n.id === picked) ?? tree[0].nodes[0];

  const zoomAt = (factor: number, x = 0, y = 0) =>
    setView((v) => {
      const z = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, v.z * factor));
      return { x: x - ((x - v.x) * z) / v.z, y: y - ((y - v.y) * z) / v.z, z };
    });

  /** Frames every branch and its name, however many there are. */
  const fit = () => {
    const el = area.current!;
    const ends = tree.map((_, i) => point(i, tree.length, LABEL, 0));
    const xs = ends.map((p) => p.x);
    const ys = ends.map((p) => p.y);
    const [left, right, top, bottom] = [Math.min(...xs) - 90, Math.max(...xs) + 90, Math.min(...ys) - 30, Math.max(...ys) + 30];
    const z = Math.max(MIN_ZOOM, Math.min(1, el.offsetWidth / (right - left), el.offsetHeight / (bottom - top)));
    setView({ x: (-(left + right) / 2) * z, y: (-(top + bottom) / 2) * z, z });
  };

  const down = (e: ReactPointerEvent) => {
    if (!fingers.current.size) travel.current = 0;
    fingers.current.set(e.pointerId, within(area.current!, e.clientX, e.clientY));
  };

  const move = (e: ReactPointerEvent) => {
    const was = fingers.current.get(e.pointerId);
    if (!was) return;
    if (e.pointerType === "mouse" && !e.buttons) return void fingers.current.delete(e.pointerId);
    const now = within(area.current!, e.clientX, e.clientY);
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    fingers.current.set(e.pointerId, now);
    travel.current += Math.hypot(now.x - was.x, now.y - was.y);
    // Capture only once it is clearly a drag, so taps still reach the nodes.
    if (travel.current > 8) area.current!.setPointerCapture(e.pointerId);
    else return;
    if (other) {
      const before = Math.hypot(was.x - other.x, was.y - other.y);
      const after = Math.hypot(now.x - other.x, now.y - other.y);
      if (before > 10) zoomAt(after / before, (now.x + other.x) / 2, (now.y + other.y) / 2);
    } else {
      setView((v) => ({ ...v, x: v.x + now.x - was.x, y: v.y + now.y - was.y }));
    }
  };

  const up = (e: ReactPointerEvent) => {
    fingers.current.delete(e.pointerId);
  };

  return (
    <Overlay label="Skill tree" className="bg-[#0b0814] !p-0">
      <div className="absolute inset-0 flex flex-col pt-[var(--safe-top)] pr-[var(--safe-right)] pb-[var(--safe-bottom)] pl-[var(--safe-left)]">
        <header className="flex shrink-0 items-center gap-2 border-b-2 border-slate px-3 py-1.5 roomy:gap-3 roomy:py-3">
          <h2 className="font-display text-3xl leading-none text-gold roomy:text-5xl roomy:leading-none">Skill tree</h2>
          <p aria-live="polite" className="flex-1 text-xl leading-none roomy:text-3xl roomy:leading-none">
            {CLASSES[s.cls].name}. <span className={s.sp ? "text-gold" : "text-ash"}>{s.sp} skill {s.sp === 1 ? "point" : "points"}</span>
          </p>
          <Button className="w-11 px-0 text-center" aria-label="Zoom out" onClick={() => zoomAt(0.75)}>
            −
          </Button>
          <Button className="w-11 px-0 text-center" aria-label="Zoom in" onClick={() => zoomAt(1.33)}>
            +
          </Button>
          <Button className="px-3" onClick={fit}>
            See all
          </Button>
          <Button className="px-3" disabled={!Object.keys(s.nodes).length} onClick={game.resetTree}>
            Reset
          </Button>
          <Button onClick={game.openStatus}>Status</Button>
          <Button kind="primary" data-main="" onClick={game.closeStatus}>
            Done
          </Button>
        </header>

        <div className="flex min-h-0 flex-1">
          <div
            ref={area}
            className="touch-surface relative min-w-0 flex-1 cursor-grab overflow-hidden active:cursor-grabbing"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onWheel={(e) => {
              const p = within(area.current!, e.clientX, e.clientY);
              zoomAt(e.deltaY > 0 ? 0.88 : 1.14, p.x, p.y);
            }}
            onClickCapture={(e) => {
              if (travel.current > 8 && e.detail) e.stopPropagation();
            }}
          >
            <div className="absolute top-1/2 left-1/2 size-0" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
              <Links tree={tree} ranks={s.nodes} />
              <span className="absolute grid size-24 -translate-1/2 place-items-center rounded-full border-4 border-gold bg-ink shadow-[0_0_30px_6px_rgba(245,203,92,0.35)]">
                <img src={hero} alt="" className="pixelated size-16 max-w-none" />
              </span>
              {tree.map((b, i) => {
                const label = point(i, tree.length, LABEL, 0);
                return (
                  <span
                    key={b.name}
                    className="hud-text absolute -translate-1/2 text-4xl leading-none whitespace-nowrap"
                    style={{ left: label.x, top: label.y, color: b.color }}
                  >
                    {b.name}
                  </span>
                );
              })}
              {tree.map((b, i) =>
                b.nodes.map((n) => {
                  const at = point(i, tree.length, ...PLACE[n.key]);
                  const rank = s.nodes[n.id] ?? 0;
                  const open = !rank && !nodeLock(s.cls, n, s.nodes, 99);
                  const button = n.skill && s.cls !== "wanderer" ? (s.ult === n.skill ? "U" : s.equipped.indexOf(n.skill) + 1) : 0;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      aria-label={`${n.name}, ${b.name} branch, rank ${rank} of ${n.max}`}
                      aria-pressed={picked === n.id}
                      onClick={() => setPicked(n.id)}
                      onFocus={(e) => {
                        if (e.target.matches(":focus-visible")) setView((v) => ({ ...v, x: -at.x * v.z, y: -at.y * v.z }));
                      }}
                      className={cn(
                        "absolute grid -translate-1/2 cursor-pointer place-items-center rounded-full border-4",
                        rank ? "bg-[#221c33]" : open ? "border-bone/80 bg-ink" : "border-slate bg-ink",
                        picked === n.id && "outline-4 outline-offset-4 outline-bone",
                      )}
                      style={{
                        left: at.x,
                        top: at.y,
                        width: SIZE[n.key],
                        height: SIZE[n.key],
                        borderColor: rank ? b.color : undefined,
                        boxShadow: rank ? `0 0 18px 4px ${b.color}88` : open ? `0 0 12px 1px ${b.color}66` : undefined,
                      }}
                    >
                      <span className={cn("grid place-items-center", !rank && !open && "opacity-35 grayscale")}>
                        <PixelIcon name={n.icon} scale={n.skill ? (n.key === "u" ? 3 : 2) : 3} />
                      </span>
                      <span className="hud-text absolute top-full mt-0.5 text-lg leading-none whitespace-nowrap">
                        {rank}/{n.max}
                      </span>
                      {button ? (
                        <span className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-gold text-lg leading-none text-ink">{button}</span>
                      ) : null}
                    </button>
                  );
                }),
              )}
            </div>
            <p className="anim-hint hud-text pointer-events-none absolute bottom-1 left-3 text-lg leading-none text-ash">Drag to move. Pinch or scroll to zoom.</p>
          </div>

          <Details game={game} s={s} node={node} branch={tree[node.branch]} />
        </div>
      </div>
    </Overlay>
  );
}

/** Lines from parent to child, lit in the branch colour once walked. */
function Links({ tree, ranks }: { tree: Branch[]; ranks: Snapshot["nodes"] }) {
  return (
    <svg className="pointer-events-none absolute overflow-visible" width="1" height="1" aria-hidden="true">
      {tree.map((b, i) =>
        b.nodes.flatMap((n) => {
          const to = point(i, tree.length, ...PLACE[n.key]);
          const parents = PARENTS[n.key].map((key) => b.nodes.find((p) => p.key === key)!);
          return (parents.length ? parents : [null]).map((parent) => {
            const from = parent ? point(i, tree.length, ...PLACE[parent.key]) : { x: 0, y: 0 };
            const reached = !parent || !!ranks[parent.id];
            const walked = reached && !!ranks[n.id];
            return (
              <g key={`${n.id}-${parent?.key ?? "root"}`}>
                {walked && <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={b.color} strokeWidth="14" opacity="0.3" />}
                <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={walked || reached ? b.color : "#332d45"} strokeWidth="5" opacity={walked ? 1 : reached ? 0.45 : 1} />
              </g>
            );
          });
        }),
      )}
    </svg>
  );
}

/** Everything about the chosen node, and the buttons that act on it. */
function Details({ game, s, node, branch }: { game: Game; s: Snapshot; node: TreeNode; branch: Branch }) {
  const rank = s.nodes[node.id] ?? 0;
  const lock = nodeLock(s.cls, node, s.nodes, s.sp);
  const skill = node.skill ? ABILITIES[node.skill] : null;
  const kind = skill ? (skill.ultimate ? "Ultimate" : "Skill") : "Talent";

  return (
    <aside className="flex w-60 shrink-0 flex-col border-l-2 border-slate bg-ink roomy:w-90">
      <div className="min-h-0 flex-1 overflow-y-auto p-2.5 roomy:p-5">
        <div className="flex items-center gap-2.5">
          <PixelIcon name={node.icon} scale={skill ? 2 : 3} />
          <div>
            <h3 className="text-2xl leading-none roomy:text-3xl roomy:leading-none" style={{ color: branch.color }}>
              {node.name}
            </h3>
            <p className="mt-0.5 text-lg leading-none text-ash">
              {kind}, rank {rank} of {node.max}
            </p>
          </div>
        </div>
        {skill ? (
          <>
            <p className="mt-2 text-lg leading-none roomy:text-2xl roomy:leading-none">{skill.text}</p>
            <p className="mt-1.5 text-lg leading-none text-ash">
              {skill.mana ? `${skill.mana} mana, ready` : "Ready"} every {skill.cooldown}s
            </p>
          </>
        ) : (
          <div className="mt-2 text-lg leading-none roomy:text-2xl roomy:leading-none">
            {rank > 0 && <p>Now: {describeMods(node.mods!, rank)}</p>}
            {rank < node.max && <p className={cn(rank > 0 && "mt-1.5 text-gold")}>{rank > 0 ? "Next: " : ""}{describeMods(node.mods!, rank + 1)}</p>}
          </div>
        )}
      </div>

      <div className="shrink-0 space-y-1.5 p-2.5 pt-0 roomy:space-y-3 roomy:p-5">
        {lock && lock !== "Mastered" && <p className="text-lg leading-none text-[#ff8a7a]">{lock}</p>}
        <Button kind={lock ? "plain" : "primary"} className="w-full text-center disabled:cursor-default disabled:opacity-60" disabled={!!lock} onClick={() => game.learnNode(node.id)}>
          {lock === "Mastered" ? "Mastered" : `${rank ? "Upgrade" : "Unlock"}: ${node.cost} ${node.cost === 1 ? "point" : "points"}`}
        </Button>
        {skill && rank > 0 && s.cls === "wanderer" && <p className="text-lg leading-none text-ash">Its button follows the weapon in your hand.</p>}
        {skill && rank > 0 && s.cls !== "wanderer" && !skill.ultimate && (
          <div className="flex items-center gap-1.5">
            <span className="text-lg leading-none text-ash">Button</span>
            {[0, 1, 2].map((i) => (
              <button
                key={i}
                type="button"
                aria-pressed={s.equipped[i] === skill.id}
                aria-label={`Put ${skill.name} on button ${i + 1}`}
                onClick={() => game.equipSkill(skill.id, i)}
                className={cn(
                  "grid h-11 flex-1 cursor-pointer place-items-center border-b-4 text-2xl leading-none",
                  s.equipped[i] === skill.id ? "border-brass bg-gold text-ink" : "border-ink bg-slate hover:brightness-125",
                )}
              >
                {s.equipped[i] && s.equipped[i] !== skill.id ? <PixelIcon name={ABILITIES[s.equipped[i]!].icon} scale={1.5} /> : i + 1}
              </button>
            ))}
          </div>
        )}
        {skill && rank > 0 && s.cls !== "wanderer" && skill.ultimate && (
          <Button className="w-full text-center" disabled={s.ult === skill.id} onClick={() => game.equipSkill(skill.id, 3)}>
            {s.ult === skill.id ? "Your ultimate" : "Use as ultimate"}
          </Button>
        )}
      </div>
    </aside>
  );
}
