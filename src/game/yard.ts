import { COLS } from "./logic.ts";

export type CritterKind = "weed" | "gopher" | "wasp";

export type Critter = {
  id: string;
  kind: CritterKind;
  cols: number[];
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

export function makeYard(levelIndex: number): Critter[] {
  const n = levelIndex + 1;
  const weedHp = 5 + Math.min(8, Math.floor(n / 2));
  const yard: Critter[] = [
    critter("weed-a", "weed", [1], 1, weedHp, 1, 1, 0),
    critter("weed-b", "weed", [6], 6, weedHp + 1, 1, 6, 0),
  ];
  if (n === 1) yard.pop();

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
  const next = critters.map((critter) => ({ ...critter, cols: [...critter.cols] }));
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
      notes.push({ col: hit.col, text: "Armor", boom: false, critterId: critter.id });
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
  const next = critters.map((critter) => {
    if (critter.kind !== "gopher" || critter.hp <= 0) return critter;
    const head = critter.head + critter.dir;
    if (critter.head === critter.hole || head < 0 || head >= COLS) {
      if (critter.escapes <= 0) return critter;
      popped = true;
      return respawn(critter);
    }
    return {
      ...critter,
      cols: critter.cols.map((col) => col + critter.dir),
      head,
    };
  });
  return { critters: next, popped };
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
  return { id, kind, cols, head, hp, maxHp: hp, dir, hole, escapes };
}
