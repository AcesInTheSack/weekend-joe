export const ROWS = 8;
export const COLS = 8;
export const WEED = 8;

export type Special = "row" | "col" | "bomb" | null;
export type Rng = () => number;

export type Cell = {
  id: number;
  kind: number;
  special: Special;
  blocker: boolean;
};

export type Grid = (Cell | null)[][];
export type Pos = { r: number; c: number };

export type PlannedSpecial = {
  r: number;
  c: number;
  kind: number;
  special: Exclude<Special, null>;
};

export type Plan = {
  positions: Pos[];
  cleared: Cell[];
  specials: PlannedSpecial[];
  score: number;
  madeSpecial: boolean;
};

let seq = 1;

export function resetIds(start = 1) {
  seq = start;
}

export function makeCell(kind: number, special: Special = null, blocker = false): Cell {
  return { id: seq++, kind, special, blocker };
}

function keyOf(r: number, c: number) {
  return r * COLS + c;
}

function posOf(key: number): Pos {
  return { r: Math.floor(key / COLS), c: key % COLS };
}

export function inBounds(pos: Pos) {
  return pos.r >= 0 && pos.c >= 0 && pos.r < ROWS && pos.c < COLS;
}

export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => row.slice());
}

export function swapCells(grid: Grid, a: Pos, b: Pos): Grid {
  const next = cloneGrid(grid);
  const tmp = next[a.r][a.c];
  next[a.r][a.c] = next[b.r][b.c];
  next[b.r][b.c] = tmp;
  return next;
}

type Run = { cells: Pos[]; kind: number; dir: "h" | "v" };

export function findRuns(grid: Grid): Run[] {
  const runs: Run[] = [];

  for (let r = 0; r < ROWS; r++) {
    let c = 0;
    while (c < COLS) {
      const tile = grid[r][c];
      if (!tile || tile.blocker) {
        c += 1;
        continue;
      }
      let end = c + 1;
      while (
        end < COLS &&
        grid[r][end] &&
        !grid[r][end]!.blocker &&
        grid[r][end]!.kind === tile.kind
      ) {
        end += 1;
      }
      if (end - c >= 3) {
        const cells: Pos[] = [];
        for (let i = c; i < end; i++) cells.push({ r, c: i });
        runs.push({ cells, kind: tile.kind, dir: "h" });
      }
      c = end;
    }
  }

  for (let c = 0; c < COLS; c++) {
    let r = 0;
    while (r < ROWS) {
      const tile = grid[r][c];
      if (!tile || tile.blocker) {
        r += 1;
        continue;
      }
      let end = r + 1;
      while (
        end < ROWS &&
        grid[end][c] &&
        !grid[end][c]!.blocker &&
        grid[end][c]!.kind === tile.kind
      ) {
        end += 1;
      }
      if (end - r >= 3) {
        const cells: Pos[] = [];
        for (let i = r; i < end; i++) cells.push({ r: i, c });
        runs.push({ cells, kind: tile.kind, dir: "v" });
      }
      r = end;
    }
  }

  return runs;
}

function neighbors(pos: Pos): Pos[] {
  return [
    { r: pos.r - 1, c: pos.c },
    { r: pos.r + 1, c: pos.c },
    { r: pos.r, c: pos.c - 1 },
    { r: pos.r, c: pos.c + 1 },
  ].filter(inBounds);
}

function samePos(a: Pos, b: Pos) {
  return a.r === b.r && a.c === b.c;
}

function activationKeys(grid: Grid, a: Pos, b: Pos): { keys: Set<number>; bombs: Set<number> } | null {
  const tileA = grid[a.r][a.c];
  const tileB = grid[b.r][b.c];
  if (!tileA || !tileB) return null;

  const keys = new Set<number>();
  const bombs = new Set<number>();
  const add = (r: number, c: number) => {
    if (grid[r][c]) keys.add(keyOf(r, c));
  };
  const addKind = (kind: number) => {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tile = grid[r][c];
        if (tile && !tile.blocker && tile.kind === kind) add(r, c);
      }
    }
  };
  const addRow = (r: number) => {
    for (let c = 0; c < COLS; c++) add(r, c);
  };
  const addCol = (c: number) => {
    for (let r = 0; r < ROWS; r++) add(r, c);
  };
  const lineOf = (tile: Cell, pos: Pos) => {
    if (tile.special === "row") addRow(pos.r);
    if (tile.special === "col") addCol(pos.c);
  };

  const aBomb = tileA.special === "bomb";
  const bBomb = tileB.special === "bomb";
  const aLine = tileA.special === "row" || tileA.special === "col";
  const bLine = tileB.special === "row" || tileB.special === "col";

  if (aBomb && bBomb) {
    bombs.add(tileA.id);
    bombs.add(tileB.id);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c] && !grid[r][c]!.blocker) add(r, c);
      }
    }
    return { keys, bombs };
  }

  if (aBomb || bBomb) {
    const bomb = aBomb ? tileA : tileB;
    const other = aBomb ? tileB : tileA;
    const otherPos = aBomb ? b : a;
    bombs.add(bomb.id);
    add(a.r, a.c);
    add(b.r, b.c);
    if (!other.blocker) addKind(other.kind);
    if (other.special === "row") addRow(otherPos.r);
    if (other.special === "col") addCol(otherPos.c);
    return { keys, bombs };
  }

  if (aLine && bLine) {
    lineOf(tileA, a);
    lineOf(tileB, b);
    return { keys, bombs };
  }

  return null;
}

function expandClears(grid: Grid, clear: Set<number>, skipBombs: Set<number>) {
  const queue = [...clear];
  const exploded = new Set<number>();

  while (queue.length > 0) {
    const key = queue.pop()!;
    const pos = posOf(key);
    const tile = grid[pos.r][pos.c];
    if (!tile || exploded.has(tile.id) || !tile.special) continue;
    if (tile.special === "bomb" && skipBombs.has(tile.id)) {
      exploded.add(tile.id);
      continue;
    }
    exploded.add(tile.id);
    const extra: number[] = [];
    if (tile.special === "row") {
      for (let c = 0; c < COLS; c++) extra.push(keyOf(pos.r, c));
    } else if (tile.special === "col") {
      for (let r = 0; r < ROWS; r++) extra.push(keyOf(r, pos.c));
    } else if (tile.special === "bomb") {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const other = grid[r][c];
          if (other && !other.blocker && other.kind === tile.kind) extra.push(keyOf(r, c));
        }
      }
    }
    for (const next of extra) {
      if (!grid[posOf(next).r][posOf(next).c]) continue;
      if (!clear.has(next)) {
        clear.add(next);
        queue.push(next);
      }
    }
  }

  let grew = true;
  while (grew) {
    grew = false;
    for (const key of [...clear]) {
      const pos = posOf(key);
      for (const near of neighbors(pos)) {
        const tile = grid[near.r][near.c];
        const nearKey = keyOf(near.r, near.c);
        if (tile?.blocker && !clear.has(nearKey)) {
          clear.add(nearKey);
          grew = true;
        }
      }
    }
  }
}

function specialsFromRuns(runs: Run[], focus?: [Pos, Pos]): PlannedSpecial[] {
  const byCell = new Map<number, PlannedSpecial>();

  for (const run of runs) {
    if (run.cells.length < 4) continue;
    let pivot = run.cells[Math.floor((run.cells.length - 1) / 2)];
    if (focus) {
      const hit = run.cells.find((cell) => focus.some((f) => samePos(f, cell)));
      if (hit) pivot = hit;
    }
    const special: Exclude<Special, null> =
      run.cells.length >= 5 ? "bomb" : run.dir === "h" ? "row" : "col";
    const id = keyOf(pivot.r, pivot.c);
    const existing = byCell.get(id);
    if (!existing) {
      byCell.set(id, { r: pivot.r, c: pivot.c, kind: run.kind, special });
    } else if (existing.special !== special || special === "bomb") {
      existing.special = "bomb";
      existing.kind = run.kind;
    }
  }

  return [...byCell.values()];
}

function scoreClears(cells: Cell[], chain: number, specialsMade: number) {
  let score = specialsMade * 120;
  for (const tile of cells) {
    if (tile.blocker) score += 90;
    else if (tile.special === "bomb") score += 70;
    else if (tile.special) score += 55;
    else score += 40;
  }
  return score * chain;
}

export function planBoard(grid: Grid, chain: number, focus?: [Pos, Pos]): Plan | null {
  const clear = new Set<number>();
  const skipBombs = new Set<number>();

  if (focus && chain === 1) {
    const activated = activationKeys(grid, focus[0], focus[1]);
    if (activated) {
      for (const key of activated.keys) clear.add(key);
      for (const id of activated.bombs) skipBombs.add(id);
    }
  }

  const runs = findRuns(grid);
  for (const run of runs) {
    for (const cell of run.cells) clear.add(keyOf(cell.r, cell.c));
  }

  if (clear.size === 0) return null;

  expandClears(grid, clear, skipBombs);

  const specials = specialsFromRuns(runs, focus);
  const positions: Pos[] = [];
  const cleared: Cell[] = [];
  for (const key of clear) {
    const pos = posOf(key);
    const tile = grid[pos.r][pos.c];
    if (!tile) continue;
    positions.push(pos);
    cleared.push(tile);
  }
  if (positions.length === 0) return null;

  return {
    positions,
    cleared,
    specials,
    score: scoreClears(cleared, chain, specials.length),
    madeSpecial: specials.length > 0,
  };
}

export function applyPlan(grid: Grid, plan: Plan): {
  grid: Grid;
  specials: { cell: Cell; origin: Pos }[];
} {
  const next = cloneGrid(grid);
  for (const pos of plan.positions) next[pos.r][pos.c] = null;
  const specials: { cell: Cell; origin: Pos }[] = [];
  for (const spec of plan.specials) {
    const cell = makeCell(spec.kind, spec.special, false);
    next[spec.r][spec.c] = cell;
    specials.push({ cell, origin: { r: spec.r, c: spec.c } });
  }
  return { grid: next, specials };
}

export function collapse(grid: Grid): Grid {
  const next: Grid = Array.from({ length: ROWS }, () => Array<Cell | null>(COLS).fill(null));

  for (let c = 0; c < COLS; c++) {
    let r = ROWS - 1;
    while (r >= 0) {
      if (grid[r][c]?.blocker) {
        next[r][c] = grid[r][c];
        r -= 1;
        continue;
      }
      const bottom = r;
      while (r >= 0 && !grid[r][c]?.blocker) r -= 1;
      const top = r + 1;
      const stack: Cell[] = [];
      for (let row = bottom; row >= top; row--) {
        const tile = grid[row][c];
        if (tile) stack.push(tile);
      }
      for (let i = 0; i < stack.length; i++) next[bottom - i][c] = stack[i];
    }
  }

  return next;
}

export function refill(grid: Grid, kinds: number, rng: Rng): { grid: Grid; spawned: Cell[] } {
  const next = cloneGrid(grid);
  const spawned: Cell[] = [];
  const gemKinds = Math.max(3, Math.min(kinds, WEED));
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      if (next[r][c]) continue;
      const cell = makeCell(Math.floor(rng() * gemKinds));
      next[r][c] = cell;
      spawned.push(cell);
    }
  }
  return { grid: next, spawned };
}

function placeWeeds(count: number, rng: Rng) {
  const spots = new Set<number>();
  let guard = 0;
  while (spots.size < count && guard < 400) {
    guard += 1;
    const r = 1 + Math.floor(rng() * (ROWS - 2));
    const c = Math.floor(rng() * COLS);
    let inCol = 0;
    for (const spot of spots) if (spot % COLS === c) inCol += 1;
    if (inCol >= 2) continue;
    spots.add(keyOf(r, c));
  }
  return spots;
}

function pickKind(grid: Grid, r: number, c: number, kinds: number, rng: Rng) {
  const banned = new Set<number>();
  const above = r >= 2 ? grid[r - 1][c] : null;
  const above2 = r >= 2 ? grid[r - 2][c] : null;
  if (above && above2 && !above.blocker && !above2.blocker && above.kind === above2.kind) {
    banned.add(above.kind);
  }
  const left = c >= 2 ? grid[r][c - 1] : null;
  const left2 = c >= 2 ? grid[r][c - 2] : null;
  if (left && left2 && !left.blocker && !left2.blocker && left.kind === left2.kind) {
    banned.add(left.kind);
  }
  for (let attempt = 0; attempt < 16; attempt++) {
    const kind = Math.floor(rng() * kinds);
    if (!banned.has(kind)) return kind;
  }
  for (let kind = 0; kind < kinds; kind++) if (!banned.has(kind)) return kind;
  return 0;
}

function fillBoard(kinds: number, weeds: Set<number>, rng: Rng): Grid {
  const grid: Grid = Array.from({ length: ROWS }, () => Array<Cell | null>(COLS).fill(null));
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (weeds.has(keyOf(r, c))) {
        grid[r][c] = makeCell(WEED, null, true);
      } else {
        grid[r][c] = makeCell(pickKind(grid, r, c, kinds, rng));
      }
    }
  }
  return grid;
}

export function hasMove(grid: Grid) {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tile = grid[r][c];
      if (!tile || tile.blocker) continue;
      const neighborsToTry = [
        { r, c: c + 1 },
        { r: r + 1, c },
      ];
      for (const next of neighborsToTry) {
        if (!inBounds(next)) continue;
        const other = grid[next.r][next.c];
        if (!other || other.blocker) continue;
        const swapped = swapCells(grid, { r, c }, next);
        if (planBoard(swapped, 1, [next, { r, c }])) return true;
      }
    }
  }
  return false;
}

export function findBestHint(grid: Grid, preferred: number[]): [Pos, Pos] | null {
  const want = new Set(preferred);
  let best: { pair: [Pos, Pos]; score: number } | null = null;
  let any: [Pos, Pos] | null = null;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tile = grid[r][c];
      if (!tile || tile.blocker) continue;
      for (const next of [
        { r, c: c + 1 },
        { r: r + 1, c },
      ]) {
        if (!inBounds(next) || !grid[next.r][next.c] || grid[next.r][next.c]?.blocker) continue;
        const from = { r, c };
        const swapped = swapCells(grid, from, next);
        const plan = planBoard(swapped, 1, [next, from]);
        if (!plan) continue;
        if (!any) any = [from, next];
        const aimed = plan.positions.filter((pos) => want.has(pos.c)).length;
        if (aimed === 0) continue;
        const score = aimed * 10 + plan.cleared.length;
        if (!best || score > best.score) best = { pair: [from, next], score };
      }
    }
  }
  return best?.pair ?? any;
}

export function findHint(grid: Grid): [Pos, Pos] | null {
  return findBestHint(grid, []);
}

export function createBoard(kinds: number, weedCount: number, rng: Rng = Math.random): Grid {
  const safeKinds = Math.max(3, Math.min(kinds, WEED));
  const weeds = placeWeeds(weedCount, rng);
  let grid = fillBoard(safeKinds, weeds, rng);
  for (let attempt = 0; attempt < 24 && (findRuns(grid).length > 0 || !hasMove(grid)); attempt++) {
    grid = fillBoard(safeKinds, weeds, rng);
  }
  return grid;
}

export function shuffleBoard(grid: Grid, rng: Rng = Math.random): Grid {
  const slots: Pos[] = [];
  const tiles: Cell[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tile = grid[r][c];
      if (tile && !tile.blocker) {
        slots.push({ r, c });
        tiles.push(tile);
      }
    }
  }

  for (let attempt = 0; attempt < 40; attempt++) {
    const order = tiles.slice();
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const swap = order[i];
      order[i] = order[j];
      order[j] = swap;
    }
    const next = cloneGrid(grid);
    slots.forEach((slot, index) => {
      next[slot.r][slot.c] = order[index];
    });
    if (findRuns(next).length === 0 && hasMove(next)) return next;
  }

  return grid;
}

export function starsFor(score: number, goal: number) {
  if (score >= goal * 1.7) return 3;
  if (score >= goal * 1.3) return 2;
  return 1;
}

export function emptyGrid(): Grid {
  return Array.from({ length: ROWS }, () => Array<Cell | null>(COLS).fill(null));
}
