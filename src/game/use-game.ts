import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  resumeAudio,
  setMuted as setAudioMuted,
  sfxBad,
  sfxClick,
  sfxLose,
  sfxMatch,
  sfxSpecial,
  sfxSwap,
  sfxWin,
  unlockAudio,
} from "@/game/audio";
import { LEVELS, comboLabel, type LevelDef } from "@/game/levels";
import {
  ROWS,
  COLS,
  applyPlan,
  collapse,
  createBoard,
  emptyGrid,
  findBestHint,
  findRuns,
  hasMove,
  inBounds,
  planBoard,
  refill,
  shuffleBoard,
  swapCells,
  type Cell,
  type Grid,
  type Plan,
  type Pos,
  type Special,
} from "@/game/logic";
import { emptySave, loadSave, writeSave, type SaveData } from "@/game/save";
import { applyShots, aimColumns, makeYard, shotColor, stepYard, yardAlive, type Critter } from "@/game/yard";

export type Piece = {
  id: number;
  kind: number;
  special: Special;
  blocker: boolean;
  r: number;
  c: number;
  x: number;
  y: number;
  scale: number;
  land: boolean;
  hint: boolean;
  hintStep: number;
};

export type Floater = { id: number; x: number; y: number; text: string };
export type Spark = { id: number; x: number; y: number; dx: number; dy: number };
export type Shot = { id: number; col: number; color: string; text: string; boom: boolean; power: number };

export type Result = {
  kind: "win" | "lose";
  score: number;
  bonus: number;
  stars: number;
  reward: string;
};

type Screen = "title" | "yard" | "play";
type Phase = "idle" | "busy" | "win" | "lose";

const MATCH_QUIPS = [
  "That's the stuff.",
  "Weekend speed.",
  "Right where it belongs.",
  "Look at that.",
  "Saturday science.",
];
const WEED_QUIPS = ["Weeds don't get weekends.", "Out of the lawn.", "Joe handles it."];
const SPECIAL_QUIPS = ["Now we're cooking.", "Big weekend energy.", "That's a project."];
const BAD_QUIPS = ["Not a match.", "Try the neighbor.", "Joe squints. Nope."];

function pick(lines: string[]) {
  return lines[Math.floor(Math.random() * lines.length)] ?? lines[0];
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3;
}

function easeOutBack(t: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function piecesFromGrid(grid: Grid): Piece[] {
  const pieces: Piece[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tile = grid[r][c];
      if (!tile) continue;
      pieces.push(pieceFrom(tile, r, c));
    }
  }
  return pieces;
}

function pieceFrom(tile: Cell, r: number, c: number): Piece {
  return {
    id: tile.id,
    kind: tile.kind,
    special: tile.special,
    blocker: tile.blocker,
    r,
    c,
    x: c,
    y: r,
    scale: 1,
    land: false,
    hint: false,
    hintStep: 0,
  };
}

export function useWeekendJoe() {
  const [screen, setScreen] = useState<Screen>("title");
  const [phase, setPhase] = useState<Phase>("idle");
  const [levelIndex, setLevelIndex] = useState(0);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(0);
  const [message, setMessage] = useState("The grill is cold. The day is not.");
  const [selected, setSelected] = useState<Pos | null>(null);
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [sparks, setSparks] = useState<Spark[]>([]);
  const [yard, setYard] = useState<Critter[]>([]);
  const [shots, setShots] = useState<Shot[]>([]);
  const [shaking, setShaking] = useState(false);
  const [joeSmash, setJoeSmash] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [save, setSave] = useState<SaveData>(emptySave);
  const [settledTick, setSettledTick] = useState(0);

  const piecesRef = useRef<Piece[]>([]);
  const gridRef = useRef<Grid>(emptyGrid());
  const scoreRef = useRef(0);
  const movesRef = useRef(0);
  const levelRef = useRef(0);
  const busyRef = useRef(false);
  const runGen = useRef(0);
  const mountedRef = useRef(true);
  const selectedRef = useRef<Pos | null>(null);
  const dragRef = useRef<{ r: number; c: number; x: number; y: number; moved: boolean; prev: Pos | null } | null>(
    null,
  );
  const fxRef = useRef(1);
  const yardRef = useRef<Critter[]>([]);
  const shotSeq = useRef(1);

  const level: LevelDef = LEVELS[levelIndex] ?? LEVELS[0];

  function setPiecesSync(next: Piece[]) {
    piecesRef.current = next;
    if (mountedRef.current) setPieces(next);
  }

  function setYardSync(next: Critter[]) {
    yardRef.current = next;
    if (mountedRef.current) setYard(next);
  }

  function blast(plan: Plan) {
    const power = Array.from({ length: COLS }, () => 0);
    const color = Array.from({ length: COLS }, () => "#ffd23a");
    plan.positions.forEach((pos, index) => {
      const cell = plan.cleared[index];
      if (!cell) return;
      power[pos.c] += cell.special ? 3 : cell.blocker ? 2 : 1;
      color[pos.c] = shotColor(cell.kind);
    });
    const hits = power.flatMap((amount, col) => (amount > 0 ? [{ col, power: amount }] : []));
    const shot = applyShots(yardRef.current, hits);
    setYardSync(shot.critters);
    const fired: Shot[] = shot.notes.map((note) => ({
      id: shotSeq.current++,
      col: note.col,
      color: color[note.col] ?? "#ffd23a",
      text: note.text,
      boom: note.boom,
      power: power[note.col] ?? 1,
    }));
    if (fired.length > 0) {
      setShots((list) => [...list.slice(-18), ...fired]);
      if (fired.some((item) => item.boom)) punch();
      window.setTimeout(() => {
        const ids = new Set(fired.map((item) => item.id));
        setShots((list) => list.filter((item) => !ids.has(item.id)));
      }, 880);
    }
    if (shot.notes.some((note) => note.text === "Broke")) setMessage("The bush broke. He's less hidden.");
    else if (shot.notes.some((note) => note.text === "Bush")) setMessage("He's behind a bush. Hit that column again.");
    else if (shot.popped) setMessage("It ducked into the hole and popped up over there.");
    else if (shot.notes.some((note) => note.boom)) {
      setMessage("That one's cleared.");
      smashJoe();
    }
    else if (shot.notes.some((note) => note.critterId)) setMessage("Hit. Keep matching under it.");
    else if (shot.notes.length > 0) setMessage("Nothing in that column. Match under what's up there.");
    return yardAlive(shot.critters) === 0;
  }

  useEffect(() => {
    mountedRef.current = true;
    const loaded = loadSave();
    setSave(loaded);
    setAudioMuted(loaded.muted);
    return () => {
      mountedRef.current = false;
      runGen.current += 1;
    };
  }, []);

  useEffect(() => {
    if (phase !== "idle" || screen !== "play") return;
    const teaching = levelRef.current < 2;
    const timer = window.setTimeout(() => {
      const hint = findBestHint(gridRef.current, teaching ? aimColumns(yardRef.current) : []);
      if (!hint) return;
      const [a, b] = hint;
      setPiecesSync(
        piecesRef.current.map((piece) => {
          const first = piece.r === a.r && piece.c === a.c;
          const second = piece.r === b.r && piece.c === b.c;
          return {
            ...piece,
            hint: first || second,
            hintStep: teaching ? (first ? 1 : second ? 2 : 0) : 0,
          };
        }),
      );
      if (teaching) setMessage("Swap 1 into 2. That column shoots up.");
    }, teaching ? 3000 : 6500);
    return () => window.clearTimeout(timer);
  }, [phase, screen, settledTick]);

  function animate(ms: number, render: (t: number) => void, gen: number) {
    const duration = prefersReducedMotion() ? Math.min(70, ms * 0.25) : ms;
    return new Promise<void>((resolve) => {
      const start = performance.now();
      const frame = (now: number) => {
        if (!mountedRef.current || runGen.current !== gen) {
          resolve();
          return;
        }
        const raw = Math.min(1, (now - start) / duration);
        render(raw);
        if (raw < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
  }

  function commitSave(scoreValue: number, didWin: boolean, stars: number) {
    setSave((prev) => {
      const next: SaveData = { ...prev, stars: [...prev.stars] };
      next.best = Math.max(next.best, scoreValue);
      if (didWin) {
        next.lifetime += scoreValue;
        next.stars[levelRef.current] = Math.max(next.stars[levelRef.current] ?? 0, stars);
        next.unlocked = Math.max(next.unlocked, Math.min(LEVELS.length, levelRef.current + 2));
      }
      writeSave(next);
      return next;
    });
  }

  function dismissBrief() {
    setSave((prev) => {
      if (prev.yardBriefed) return prev;
      const next = { ...prev, yardBriefed: true };
      writeSave(next);
      return next;
    });
  }

  function smashJoe() {
    const id = fxRef.current++;
    setJoeSmash(id);
    window.setTimeout(() => {
      if (!mountedRef.current) return;
      setJoeSmash((current) => (current === id ? 0 : current));
    }, 1100);
  }

  function toggleMute() {
    setSave((prev) => {
      const next = { ...prev, muted: !prev.muted };
      setAudioMuted(next.muted);
      writeSave(next);
      return next;
    });
  }

  function punch() {
    if (prefersReducedMotion()) return;
    setShaking(false);
    requestAnimationFrame(() => setShaking(true));
  }

  function burst(positions: Pos[], text: string) {
    if (positions.length === 0) return;
    const idBase = fxRef.current++;
    const center = positions.reduce(
      (acc, pos) => ({ r: acc.r + pos.r, c: acc.c + pos.c }),
      { r: 0, c: 0 },
    );
    setFloaters((list) => [
      ...list.slice(-6),
      { id: idBase, x: center.c / positions.length, y: center.r / positions.length, text },
    ]);
    const nextSparks = positions.slice(0, 8).flatMap((pos, index) =>
      [0, 1, 2, 3].map((arm) => {
        const angle = (arm / 4) * Math.PI * 2 + index * 0.4;
        const dist = 16 + (arm % 3) * 8;
        return {
          id: idBase * 100 + index * 10 + arm,
          x: pos.c,
          y: pos.r,
          dx: Math.cos(angle) * dist,
          dy: Math.sin(angle) * dist,
        };
      }),
    );
    setSparks((list) => [...list, ...nextSparks].slice(-72));
  }

  async function slide(idA: number, idB: number, toA: Pos, toB: Pos, gen: number) {
    const base = piecesRef.current.map((piece) => ({ ...piece, hint: false, hintStep: 0 }));
    const startA = base.find((piece) => piece.id === idA);
    const startB = base.find((piece) => piece.id === idB);
    if (!startA || !startB) return;
    await animate(
      150,
      (t) => {
        const eased = easeOutCubic(t);
        setPiecesSync(
          base.map((piece) => {
            if (piece.id === idA) {
              return { ...piece, x: lerp(startA.x, toA.c, eased), y: lerp(startA.y, toA.r, eased) };
            }
            if (piece.id === idB) {
              return { ...piece, x: lerp(startB.x, toB.c, eased), y: lerp(startB.y, toB.r, eased) };
            }
            return piece;
          }),
        );
      },
      gen,
    );
    if (runGen.current !== gen) return;
    setPiecesSync(
      base.map((piece) => {
        if (piece.id === idA) return { ...piece, x: toA.c, y: toA.r, r: toA.r, c: toA.c };
        if (piece.id === idB) return { ...piece, x: toB.c, y: toB.r, r: toB.r, c: toB.c };
        return piece;
      }),
    );
  }

  async function playMotions(
    motions: { piece: Piece; fromX: number; fromY: number; toX: number; toY: number; fresh: boolean }[],
    gen: number,
  ) {
    await animate(
      280,
      (t) => {
        const eased = easeOutCubic(t);
        setPiecesSync(
          motions.map((motion) => ({
            ...motion.piece,
            x: lerp(motion.fromX, motion.toX, eased),
            y: lerp(motion.fromY, motion.toY, eased),
            scale: motion.fromY < 0 ? lerp(0.72, 1, t) : 1,
            land: false,
            hint: false,
            hintStep: 0,
          })),
        );
      },
      gen,
    );
    if (runGen.current !== gen) return;
    setPiecesSync(
      motions.map((motion) => ({
        ...motion.piece,
        x: motion.toX,
        y: motion.toY,
        scale: 1,
        land: motion.fresh || motion.fromY !== motion.toY,
        hint: false,
        hintStep: 0,
      })),
    );
  }

  async function resolveChain(first: Plan, gen: number) {
    let plan: Plan | null = first;
    let chain = 1;
    let working = gridRef.current;

    while (plan && chain <= 20) {
      if (runGen.current !== gen) return;
      sfxMatch(chain);
      if (plan.madeSpecial) sfxSpecial();
      if (plan.cleared.length >= 5 || chain >= 2) punch();
      burst(plan.positions, `+${plan.score}`);
      const label = comboLabel(chain);
      if (plan.cleared.some((cell) => cell.blocker)) setMessage(pick(WEED_QUIPS));
      else if (plan.madeSpecial) setMessage(pick(SPECIAL_QUIPS));
      else if (label) setMessage(label);
      else setMessage(pick(MATCH_QUIPS));
      if (plan.cleared.length >= 5 || chain >= 3) smashJoe();

      scoreRef.current += plan.score;
      setScore(scoreRef.current);
      const clearedYard = blast(plan);

      const clearIds = new Set(plan.cleared.map((cell) => cell.id));
      const base = piecesRef.current.map((piece) => ({ ...piece, hint: false, hintStep: 0 }));
      await animate(
        160,
        (t) => {
          const eased = easeOutCubic(t);
          setPiecesSync(
            base.map((piece) => (clearIds.has(piece.id) ? { ...piece, scale: 1 - eased } : piece)),
          );
        },
        gen,
      );
      if (runGen.current !== gen) return;

      const remain = new Map(
        piecesRef.current.filter((piece) => !clearIds.has(piece.id)).map((piece) => [piece.id, piece]),
      );
      const applied = applyPlan(working, plan);
      const fallen = collapse(applied.grid);
      const filled = refill(fallen, LEVELS[levelRef.current].kinds, Math.random);
      working = filled.grid;
      gridRef.current = working;

      const specialOrigin = new Map(applied.specials.map((spec) => [spec.cell.id, spec.origin]));
      const newcomers: { id: number; c: number; r: number }[] = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const tile = working[r][c];
          if (!tile || remain.has(tile.id) || specialOrigin.has(tile.id)) continue;
          newcomers.push({ id: tile.id, c, r });
        }
      }
      const spawnIndex = new Map<number, number>();
      const perCol = Array.from({ length: COLS }, () => 0);
      for (const spawn of newcomers.sort((a, b) => a.c - b.c || b.r - a.r)) {
        spawnIndex.set(spawn.id, perCol[spawn.c]);
        perCol[spawn.c] += 1;
      }

      const motions = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const tile = working[r][c];
          if (!tile) continue;
          const piece = pieceFrom(tile, r, c);
          const prev = remain.get(tile.id);
          const origin = specialOrigin.get(tile.id);
          if (prev) {
            motions.push({
              piece,
              fromX: prev.x,
              fromY: prev.y,
              toX: c,
              toY: r,
              fresh: false,
            });
          } else if (origin) {
            motions.push({
              piece,
              fromX: origin.c,
              fromY: origin.r,
              toX: c,
              toY: r,
              fresh: true,
            });
          } else {
            const index = spawnIndex.get(tile.id) ?? 0;
            motions.push({
              piece,
              fromX: c,
              fromY: -1 - index,
              toX: c,
              toY: r,
              fresh: true,
            });
          }
        }
      }

      await playMotions(motions, gen);
      if (runGen.current !== gen) return;
      if (clearedYard) break;
      chain += 1;
      plan = planBoard(working, chain);
      if (plan) await animate(50, () => undefined, gen);
    }

    const current = LEVELS[levelRef.current];
    let popped = false;
    if (yardAlive(yardRef.current) > 0) {
      const stepped = stepYard(yardRef.current);
      popped = stepped.popped;
      setYardSync(stepped.critters);
      if (popped) setMessage("It made the hole. Popped up over there.");
    }
    if (yardAlive(yardRef.current) === 0) {
      const bonus = movesRef.current * 50;
      const total = scoreRef.current + bonus;
      scoreRef.current = total;
      setScore(total);
      const stars = clearStars(movesRef.current, current.moves);
      sfxWin();
      setResult({ kind: "win", score: total, bonus, stars, reward: current.reward });
      setPhase("win");
      commitSave(total, true, stars);
      busyRef.current = false;
      return;
    }

    if (movesRef.current <= 0) {
      sfxLose();
      setResult({
        kind: "lose",
        score: scoreRef.current,
        bonus: 0,
        stars: 0,
        reward: "They're still in the yard.",
      });
      setPhase("lose");
      commitSave(scoreRef.current, false, 0);
      busyRef.current = false;
      return;
    }

    if (!hasMove(working) || findRuns(working).length > 0) {
      const shuffled = shuffleBoard(working);
      gridRef.current = shuffled;
      setPiecesSync(piecesFromGrid(shuffled));
      setMessage("Joe shook the cooler.");
    }

    setPhase("idle");
    setSettledTick((tick) => tick + 1);
    busyRef.current = false;
  }

  async function trySwap(a: Pos, b: Pos) {
    if (busyRef.current) return;
    if (!inBounds(b)) {
      sfxBad();
      return;
    }
    const tileA = gridRef.current[a.r]?.[a.c];
    const tileB = gridRef.current[b.r]?.[b.c];
    if (!tileA || !tileB || tileA.blocker || tileB.blocker) {
      sfxBad();
      setMessage(pick(BAD_QUIPS));
      return;
    }

    busyRef.current = true;
    setPhase("busy");
    selectedRef.current = null;
    setSelected(null);
    const gen = ++runGen.current;
    setPiecesSync(piecesRef.current.map((piece) => ({ ...piece, hint: false, hintStep: 0 })));

    await slide(tileA.id, tileB.id, b, a, gen);
    if (runGen.current !== gen) return;

    const swapped = swapCells(gridRef.current, a, b);
    const plan = planBoard(swapped, 1, [b, a]);
    if (!plan) {
      sfxBad();
      setMessage(pick(BAD_QUIPS));
      await slide(tileA.id, tileB.id, a, b, gen);
      if (runGen.current !== gen) return;
      setPhase("idle");
      busyRef.current = false;
      setSettledTick((tick) => tick + 1);
      return;
    }

    gridRef.current = swapped;
    movesRef.current -= 1;
    setMoves(movesRef.current);
    sfxSwap();
    await resolveChain(plan, gen);
  }

  async function startLevel(index: number) {
    unlockAudio();
    sfxClick();
    const gen = ++runGen.current;
    const nextLevel = LEVELS[index];
    if (!nextLevel) return;
    let grid = createBoard(nextLevel.kinds, nextLevel.weeds);
    if (findRuns(grid).length > 0 || !hasMove(grid)) grid = shuffleBoard(grid);
    gridRef.current = grid;
    levelRef.current = index;
    scoreRef.current = 0;
    movesRef.current = nextLevel.moves;
    busyRef.current = true;
    setLevelIndex(index);
    setScore(0);
    setMoves(nextLevel.moves);
    setResult(null);
    setSelected(null);
    selectedRef.current = null;
    setFloaters([]);
    setSparks([]);
    const opening = makeYard(index);
    setYardSync(opening);
    setShots([]);
    const hasGopher = opening.some((critter) => critter.kind === "gopher");
    setMessage(
      hasGopher
        ? "Match under a column. The shot goes straight up. Only the pink nose counts."
        : "Match under a column. The shot goes straight up. Clear the yard.",
    );
    setScreen("play");
    setPhase("busy");
    const base = piecesFromGrid(grid).map((piece) => ({ ...piece, scale: 0.3 }));
    setPiecesSync(base);
    await animate(
      460,
      (t) => {
        setPiecesSync(
          base.map((piece) => {
            const delay = (piece.r + piece.c) * 0.03;
            const local = Math.min(1, Math.max(0, (t - delay) / 0.62));
            return { ...piece, scale: 0.3 + easeOutBack(local) * 0.7 };
          }),
        );
      },
      gen,
    );
    if (runGen.current !== gen) return;
    setPiecesSync(piecesFromGrid(grid));
    setPhase("idle");
    busyRef.current = false;
    setSettledTick((tick) => tick + 1);
  }

  function openYard() {
    unlockAudio();
    sfxClick();
    runGen.current += 1;
    busyRef.current = false;
    setPhase("idle");
    setScreen("yard");
  }

  function openTitle() {
    sfxClick();
    runGen.current += 1;
    busyRef.current = false;
    setPhase("idle");
    setScreen("title");
  }

  function playFrontier() {
    const index = Math.max(0, Math.min(LEVELS.length, save.unlocked) - 1);
    void startLevel(index);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (busyRef.current || phase !== "idle" || screen !== "play") return;
    const cell = cellFromEvent(event);
    if (!cell) return;
    const tile = gridRef.current[cell.r]?.[cell.c];
    if (!tile || tile.blocker) {
      selectedRef.current = null;
      setSelected(null);
      return;
    }
    dragRef.current = {
      r: cell.r,
      c: cell.c,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      prev: selectedRef.current,
    };
    setSelected(cell);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is unavailable for some synthetic or lost pointers.
    }
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.moved || busyRef.current) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) < 16) return;
    drag.moved = true;
    const target =
      Math.abs(dx) > Math.abs(dy)
        ? { r: drag.r, c: drag.c + (dx > 0 ? 1 : -1) }
        : { r: drag.r + (dy > 0 ? 1 : -1), c: drag.c };
    void trySwap({ r: drag.r, c: drag.c }, target);
  }

  function onPointerUp() {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.moved) return;
    const prev = drag.prev;
    const here = { r: drag.r, c: drag.c };
    if (prev && prev.r === here.r && prev.c === here.c) {
      selectedRef.current = null;
      setSelected(null);
      return;
    }
    if (prev && Math.abs(prev.r - here.r) + Math.abs(prev.c - here.c) === 1) {
      void trySwap(prev, here);
      return;
    }
    selectedRef.current = here;
    setSelected(here);
  }

  function dismissFloater(id: number) {
    setFloaters((list) => list.filter((item) => item.id !== id));
  }

  function dismissSpark(id: number) {
    setSparks((list) => list.filter((item) => item.id !== id));
  }

  return {
    screen,
    phase,
    level,
    levelIndex,
    pieces,
    score,
    moves,
    message,
    selected,
    floaters,
    sparks,
    shaking,
    result,
    save,
    yard,
    shots,
    joeSmash,
    yardLeft: yardAlive(yard),
    goalPct: Math.min(100, Math.round((score / Math.max(1, level.goal)) * 100)),
    toggleMute,
    startLevel,
    openYard,
    openTitle,
    playFrontier,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    dismissFloater,
    dismissSpark,
    dismissBrief,
    setShaking,
    resumeAudio,
  };
}

function clearStars(left: number, total: number) {
  if (left >= Math.ceil(total * 0.35)) return 3;
  if (left > 0) return 2;
  return 1;
}

function cellFromEvent(event: ReactPointerEvent<HTMLDivElement>): Pos | null {
  const rect = event.currentTarget.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const c = Math.floor((x / rect.width) * COLS);
  const r = Math.floor((y / rect.height) * ROWS);
  if (r < 0 || c < 0 || r >= ROWS || c >= COLS) return null;
  return { r, c };
}
