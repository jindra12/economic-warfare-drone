import assert from "node:assert/strict";
import test from "node:test";

import {
  createWireLayout,
  movePlayer,
  nearestCuttableWire,
  updateBattery,
  updateDetection,
} from "../src/gameLogic.js";

test("only nearby uncut wires can be cut", () => {
  const wires = [
    { id: "A", a: { x: 0, z: 0 }, b: { x: 4, z: 0 }, cut: false },
    { id: "B", a: { x: 0, z: 2 }, b: { x: 4, z: 2 }, cut: true },
  ];

  assert.equal(nearestCuttableWire(wires, { x: 2, z: 1 })?.id, "A");
  assert.equal(nearestCuttableWire(wires, { x: 10, z: 10 }), null);
  wires[0].cut = true;
  assert.equal(nearestCuttableWire(wires, { x: 2, z: 1 }), null);
});

test("diagonal movement is normalized and bounded", () => {
  const moved = movePlayer({ x: 0, z: 0 }, { x: 1, z: 1 }, 1, 2);
  assert.ok(Math.abs(moved.x - Math.SQRT2) < 1e-9);
  assert.ok(Math.abs(moved.z - Math.SQRT2) < 1e-9);
  assert.deepEqual(movePlayer({ x: 17, z: -17 }, { x: 1, z: -1 }, 1, 8), {
    x: 18,
    z: -18,
  });
});

test("detection fills in patrol range and decays in safety", () => {
  assert.equal(updateDetection(50, true, 1), 92);
  assert.equal(updateDetection(50, false, 1), 32);
  assert.equal(updateDetection(99, true, 1), 100);
  assert.equal(updateDetection(1, false, 1), 0);
});

test("inductive charging restores battery and flight drains it", () => {
  assert.equal(updateBattery(50, false, true, 1), 72);
  assert.equal(updateBattery(50, true, false, 1), 47);
  assert.equal(updateBattery(1, true, false, 1), 0);
  assert.equal(createWireLayout().length, 12);
});
