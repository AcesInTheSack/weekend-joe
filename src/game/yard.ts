import { COLS } from "./logic.ts";

export type CritterKind = "weed" | "gopher" | "wasp";

export type Critter = {
  id: string;
  kind: CritterKind;
  cols: number[];
  cover: number[];
  head: number;
  hp: number;
  maxHp: number;
  dir: -1 | 1;
  hole: number;
  escapes: number;
};

export type ColumnHit = { col: number; power: number };

export type HitNote = {
  col: number;
  text: string;
  boom: boolean;
  critterId: string | null;
};

const TILE_SHOTS = ["#ff8a2a", "#3ecf6e", "#4aa3ff", "#ffd23a", "#ff5fa2", "#ff4d3a", "#2ee0d0", "#b06bff", "#9ccc6a"];

export function shotColor(kind: number) {
  return TILE_SHOTS[kind] ?? TILE_SHOTS[0];
}

export function aimColumns(critters: Critter[]) {
  const nose = critters.filter((critter) => critter.kind === "gopher" && critter.hp > 0).map((critter) => critter.head);
  if (nose.length > 0) return nose;
  return critters.filter((critter) => critter.hp > 0).map((critter) => critter.head);
}

export function makeYard(levelIndex: number): Critter[] {
  const n = levelIndex + 1;
  if (n === 1) return [critter("weed-a", "weed", [3], 3, 3, 1, 3, 0)];
  if (n === 2) {
    const gopher = critter("gopher", "gopher", [3, 4], 4, 6, 1, 7, 0);
    return [critter("weed-a", "weed", [1], 1, 4, 1, 1, 0), gopher];
  }
  const weedHp = 5 + Math.min(8, Math.floor(n / 2));
  const yard: Critter[] = [
    critter("weed-a", "weed", [1], 1, weedHp, 1, 1, 0),
    critter("weed-b", "weed", [6], 6, weedHp + 1, 1, 6, 0),
  ];

  const head = n % 2 === 0 ? 5 : 2;
  const dir: -1 | 1 = head < 4 ? -1 : 1;
  const cols = dir === 1 ? [head - 2, head - 1, head] : [head, head + 1, head + 2];
  const hole = dir === 1 ? COLS - 1 : 0;
  yard.push(
    critter("gopher", "gopher", cols, head, 8 + Math.min(14, n), dir, hole, n >= 4 ? 1 : 0),
  );

  if (n >= 6) {
    const col = n % 2 === 0 ? 0 : 7;
    yard.push(critter("wasp", "wasp", [col], col, 6 + Math.floor(n / 3), 1, col, 0));
  }
  return yard;
}

export function yardAlive(critters: Critter[]) {
  return critters.filter((critter) => critter.hp > 0).length;
}

export function applyShots(critters: Critter[], hits: ColumnHit[]) {
  const next = critters.map((critter) => ({ ...critter, cols: [...critter.cols], cover: [...critter.cover] }));
  const notes: HitNote[] = [];
  let popped = false;

  for (const hit of hits) {
    if (hit.power <= 0 || hit.col < 0 || hit.col >= COLS) continue;
    const index = pickTarget(next, hit.col);
    if (index < 0) {
      notes.push({ col: hit.col, text: "", boom: false, critterId: null });
      continue;
    }
    const critter = next[index];
    if (critter.kind === "gopher" && hit.col !== critter.head) {
      const at = critter.cols.indexOf(hit.col);
      const left = Math.max(0, (critter.cover[at] ?? 0) - hit.power);
      if (left <= 0) {
        next[index] = {
          ...critter,
          cols: critter.cols.filter((_, index) => index !== at),
          cover: critter.cover.filter((_, index) => index !== at),
        };
        notes.push({ col: hit.col, text: "Broke", boom: false, critterId: critter.id });
      } else {
        const cover = [...critter.cover];
        cover[at] = left;
        next[index] = { ...critter, cover };
        notes.push({ col: hit.col, text: "Bush", boom: false, critterId: critter.id });
      }
      continue;
    }
    const hp = Math.max(0, critter.hp - hit.power);
    if (hp === 0 && critter.kind === "gopher" && critter.escapes > 0) {
      next[index] = respawn(critter);
      popped = true;
      notes.push({ col: hit.col, text: "Pop!", boom: true, critterId: next[index].id });
      continue;
    }
    next[index] = { ...critter, hp };
    notes.push({ col: hit.col, text: `-${hit.power}`, boom: hp === 0, critterId: critter.id });
  }

  return { critters: next.filter((critter) => critter.hp > 0), notes, popped };
}

export function stepYard(critters: Critter[]) {
  let popped = false;
  const occupied = new Set(critters.filter((critter) => critter.hp > 0).map((critter) => critter.head));
  const next = critters.map((critter) => {
    if (critter.hp <= 0) return critter;
    if (critter.kind === "gopher" && critter.head === critter.hole && critter.escapes > 0) {
      popped = true;
      occupied.delete(critter.head);
      const born = respawn(critter);
      occupied.add(born.head);
      return born;
    }
    occupied.delete(critter.head);
    const moved = pace(critter, occupied);
    occupied.add(moved.head);
    return moved;
  });
  return { critters: next, popped };
}

function pace(critter: Critter, occupied: Set<number>): Critter {
  const step = (dir: -1 | 1) => {
    const head = critter.head + dir;
    const cols = critter.cols.map((col) => col + dir);
    if (head < 0 || head >= COLS || cols.some((col) => col < 0 || col >= COLS)) return null;
    if (occupied.has(head)) return null;
    return { head, cols, dir };
  };
  const forward = step(critter.dir);
  if (forward) return { ...critter, ...forward };
  const back = (critter.dir === 1 ? -1 : 1) as -1 | 1;
  const turned = step(back);
  if (turned) return { ...critter, ...turned };
  return { ...critter, dir: back };
}

function pickTarget(critters: Critter[], col: number) {
  const living = critters
    .map((critter, index) => ({ critter, index }))
    .filter((item) => item.critter.hp > 0 && item.critter.cols.includes(col));
  const head = living.find((item) => item.critter.head === col);
  if (head) return head.index;
  const soft = living.find((item) => item.critter.kind !== "gopher");
  if (soft) return soft.index;
  return living[0]?.index ?? -1;
}

function respawn(critter: Critter): Critter {
  const dir: -1 | 1 = critter.dir === 1 ? -1 : 1;
  const head = dir === 1 ? 5 : 2;
  const cols = dir === 1 ? [head - 2, head - 1, head] : [head, head + 1, head + 2];
  return {
    ...critter,
    id: `${critter.id}-next`,
    cols,
    head,
    dir,
    hole: dir === 1 ? COLS - 1 : 0,
    hp: Math.max(6, critter.maxHp - 2),
    maxHp: Math.max(6, critter.maxHp - 2),
    escapes: critter.escapes - 1,
    cover: coverFor(cols, head),
  };
}

function critter(
  id: string,
  kind: CritterKind,
  cols: number[],
  head: number,
  hp: number,
  dir: -1 | 1,
  hole: number,
  escapes: number,
): Critter {
  return { id, kind, cols, cover: coverFor(cols, head), head, hp, maxHp: hp, dir, hole, escapes };
}

function coverFor(cols: number[], head: number) {
  return cols.map((col) => (col === head ? 0 : 4));
}
