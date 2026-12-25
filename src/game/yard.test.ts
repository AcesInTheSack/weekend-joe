import assert from "node:assert/strict";
import test from "node:test";
import { applyShots, makeYard, stepYard } from "./yard.ts";

test("a weed takes the hit in its column", () => {
  const yard = makeYard(0);
  const weed = yard.find((critter) => critter.kind === "weed");
  assert.ok(weed);
  const hit = applyShots(yard, [{ col: weed.cols[0], power: 3 }]);
  const after = hit.critters.find((critter) => critter.id === weed.id);
  assert.equal(after?.hp, weed.hp - 3);
});

test("the gopher ignores body shots and takes headshots", () => {
  const yard = makeYard(1);
  const gopher = yard.find((critter) => critter.kind === "gopher");
  assert.ok(gopher);
  const body = gopher.cols.find((col) => col !== gopher.head);
  assert.equal(typeof body, "number");
  const missed = applyShots(yard, [{ col: body as number, power: 9 }]);
  assert.equal(missed.critters.find((critter) => critter.kind === "gopher")?.hp, gopher.hp);
  assert.equal(missed.notes.some((note) => note.text === "Head!"), true);
  const landed = applyShots(yard, [{ col: gopher.head, power: 4 }]);
  assert.equal(landed.critters.find((critter) => critter.kind === "gopher")?.hp, gopher.hp - 4);
});

test("a finished gopher with another wave pops up on the other side", () => {
  const yard = makeYard(3);
  const gopher = yard.find((critter) => critter.kind === "gopher");
  assert.ok(gopher);
  assert.ok(gopher.escapes > 0);
  const hit = applyShots(yard, [{ col: gopher.head, power: gopher.hp }]);
  const next = hit.critters.find((critter) => critter.kind === "gopher");
  assert.equal(hit.popped, true);
  assert.ok(next);
  assert.notEqual(next?.head, gopher.head);
  assert.ok((next?.hp ?? 0) > 0);
});

test("the gopher crawls toward the hole, then pops if it still has an escape", () => {
  const yard = makeYard(3);
  const gopher = yard.find((critter) => critter.kind === "gopher");
  assert.ok(gopher);
  const stepped = stepYard(yard);
  const moved = stepped.critters.find((critter) => critter.id === gopher.id);
  assert.equal(moved?.head, gopher.head + gopher.dir);
  const stuck = {
    ...gopher,
    head: gopher.hole,
    cols: [gopher.hole],
  };
  const escaped = stepYard([stuck]);
  assert.equal(escaped.popped, true);
  assert.notEqual(escaped.critters[0]?.head, gopher.hole);
});
