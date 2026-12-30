import assert from "node:assert/strict";
import test from "node:test";
import { applyShots, makeYard, stepYard } from "./yard.ts";

test("a weed takes the hit in its column", () => {
  const yard = makeYard(0);
  const weed = yard.find((critter) => critter.kind === "weed");
  assert.ok(weed);
  const hit = applyShots(yard, [{ col: weed.cols[0], power: 2 }]);
  const after = hit.critters.find((critter) => critter.id === weed.id);
  assert.equal(after?.hp, weed.hp - 2);
});

test("a bush in front of the gopher breaks instead of blocking forever", () => {
  const yard = makeYard(1);
  const gopher = yard.find((critter) => critter.kind === "gopher");
  assert.ok(gopher);
  const body = gopher.cols.find((col) => col !== gopher.head);
  assert.equal(typeof body, "number");
  const chipped = applyShots(yard, [{ col: body as number, power: 3 }]);
  const hiding = chipped.critters.find((critter) => critter.kind === "gopher");
  assert.equal(hiding?.hp, gopher.hp);
  assert.equal(chipped.notes.some((note) => note.text === "Bush"), true);
  assert.ok(hiding?.cols.includes(body as number));
  const broken = applyShots(chipped.critters, [{ col: body as number, power: 3 }]);
  const after = broken.critters.find((critter) => critter.kind === "gopher");
  assert.equal(after?.hp, gopher.hp);
  assert.equal(broken.notes.some((note) => note.text === "Broke"), true);
  assert.equal(after?.cols.includes(body as number), false);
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

test("the gopher turns around at the edge instead of parking there", () => {
  const yard = makeYard(1);
  const gopher = yard.find((critter) => critter.kind === "gopher");
  assert.ok(gopher);
  assert.equal(gopher.escapes, 0);
  const pinned = {
    ...gopher,
    head: 0,
    dir: -1 as const,
    cols: [0, 1, 2],
    cover: [0, 4, 4],
  };
  const turned = stepYard([pinned]);
  const moved = turned.critters[0];
  assert.equal(turned.popped, false);
  assert.equal(moved?.dir, 1);
  assert.ok((moved?.head ?? 0) > 0);
});

test("the gopher crawls toward the hole, then pops if it still has an escape", () => {
  const yard = makeYard(3);
  const gopher = yard.find((critter) => critter.kind === "gopher");
  assert.ok(gopher);
  const stepped = stepYard([gopher]);
  const moved = stepped.critters.find((critter) => critter.id === gopher.id);
  assert.equal(moved?.head, gopher.head + gopher.dir);
  const stuck = {
    ...gopher,
    head: gopher.hole,
    cols: [gopher.hole],
    cover: [0],
  };
  const escaped = stepYard([stuck]);
  assert.equal(escaped.popped, true);
  assert.notEqual(escaped.critters[0]?.head, gopher.hole);
});
