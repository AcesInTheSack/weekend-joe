import assert from "node:assert/strict";
import test from "node:test";
import {
  COLS,
  ROWS,
  applyPlan,
  collapse,
  createBoard,
  emptyGrid,
  findHint,
  findRuns,
  hasMove,
  makeCell,
  planBoard,
  resetIds,
  shuffleBoard,
  starsFor,
  swapCells,
  type Grid,
} from "./logic.ts";

function paint(entries: [number, number, number][]): Grid {
  resetIds();
  const grid = emptyGrid();
  for (const [r, c, kind] of entries) grid[r][c] = makeCell(kind);
  return grid;
}

test("detects a horizontal run and ignores shorter ones", () => {
  const grid = paint([
    [0, 0, 1],
    [0, 1, 1],
    [0, 2, 1],
    [0, 3, 2],
    [1, 0, 2],
    [2, 0, 2],
  ]);
  const runs = findRuns(grid);
  assert.equal(runs.length, 1);
  assert.equal(runs[0].dir, "h");
  assert.equal(runs[0].cells.length, 3);
});

test("legal swap plans a clear and illegal swap does not", () => {
  const grid = paint([
    [0, 0, 0],
    [0, 1, 0],
    [0, 2, 1],
    [1, 2, 0],
    [0, 3, 2],
    [0, 4, 3],
  ]);
  assert.equal(planBoard(grid, 1), null);
  const swapped = swapCells(grid, { r: 0, c: 2 }, { r: 1, c: 2 });
  const plan = planBoard(swapped, 1, [
    { r: 1, c: 2 },
    { r: 0, c: 2 },
  ]);
  assert.ok(plan);
  assert.equal(plan.positions.length, 3);
  assert.equal(plan.specials.length, 0);
});

test("four in a row creates a row special and five creates a bomb", () => {
  const four = paint([
    [3, 0, 4],
    [3, 1, 4],
    [3, 2, 4],
    [3, 3, 4],
  ]);
  const fourPlan = planBoard(four, 1);
  assert.ok(fourPlan);
  assert.equal(fourPlan.specials.length, 1);
  assert.equal(fourPlan.specials[0].special, "row");

  const five = paint([
    [4, 0, 2],
    [4, 1, 2],
    [4, 2, 2],
    [4, 3, 2],
    [4, 4, 2],
  ]);
  const fivePlan = planBoard(five, 1);
  assert.equal(fivePlan?.specials[0].special, "bomb");
});

test("weeds beside a match are cleared and do not fall", () => {
  const grid = paint([
    [2, 1, 3],
    [2, 2, 3],
    [2, 3, 3],
  ]);
  grid[2][0] = makeCell(8, null, true);
  grid[1][2] = makeCell(8, null, true);
  const plan = planBoard(grid, 1);
  assert.ok(plan);
  assert.equal(plan.cleared.filter((cell) => cell.blocker).length, 2);
  const applied = applyPlan(grid, plan).grid;
  applied[0][2] = makeCell(1);
  const fallen = collapse(applied);
  assert.equal(fallen[2][0], null);
  assert.equal(fallen[7][2]?.kind, 1);
});

test("fresh boards are quiet and playable", () => {
  for (let i = 0; i < 20; i++) {
    const grid = createBoard(i % 2 === 0 ? 5 : 7, i % 3, () => {
      const x = Math.sin(i * 12.9898 + gridSeed++) * 43758.5453;
      return x - Math.floor(x);
    });
    assert.equal(findRuns(grid).length, 0);
    assert.equal(grid.length, ROWS);
    assert.equal(grid[0].length, COLS);
    assert.equal(hasMove(grid), true);
    assert.ok(findHint(grid));
  }
});

let gridSeed = 1;

test("shuffle keeps blockers and removes matches", () => {
  const grid = createBoard(6, 6);
  const before = grid.flat().filter((cell) => cell?.blocker).length;
  const shuffled = shuffleBoard(grid);
  const after = shuffled.flat().filter((cell) => cell?.blocker).length;
  assert.equal(before, after);
  assert.equal(findRuns(shuffled).length, 0);
  assert.equal(hasMove(shuffled), true);
});

test("stars scale with the goal", () => {
  assert.equal(starsFor(1000, 1000), 1);
  assert.equal(starsFor(1300, 1000), 2);
  assert.equal(starsFor(1700, 1000), 3);
});
