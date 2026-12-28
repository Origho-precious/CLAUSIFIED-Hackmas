import test from "node:test";
import assert from "node:assert/strict";
import {
  changeManual,
  defaultBox,
  drawBox,
  initialHistory,
  initialRange,
  moveBox,
  pointInFrame,
  record,
  stepHistory,
  validBox,
} from "../src/utils/manual.ts";

const size = { width: 1440, height: 810 };
const original = { kind: "Email address", start: 4, end: 8 };
const manual = { kind: "Manual mute", manual: true, start: 2, end: 3 };

test("map a scaled and offset frame into source pixels, including reverse drags", () => {
  const rect = { left: 130, top: 55, width: 720, height: 405 };
  const a = pointInFrame(400.3, 201.4, rect, size);
  const b = pointInFrame(100, 82.3, rect, size);
  assert.deepEqual(drawBox(a, b), [0, 54, 541, 239]);
  assert.deepEqual(drawBox(a, b), drawBox(b, a));
  assert.deepEqual(pointInFrame(900, 999, rect, size), { x: 1440, y: 810 });
});

test("clamp moved masks and reject invalid coordinates", () => {
  assert.deepEqual(moveBox([12, 10, 40, 30], -50, 2000, size), [0, 780, 40, 30]);
  assert.ok(validBox(defaultBox(size), size));
  for (const box of [
    [1, 1, 0, 12],
    [0, 0, 1400, 811],
    [1.2, 1, 30, 20],
    [-1, 0, 3, 4],
  ])
    assert.ok(!validBox(box, size));
});

test("start at the playhead with room to edit even at the end", () => {
  assert.deepEqual(initialRange(0.041667, 20), { start: 0.041667, end: 3.041667 });
  assert.deepEqual(initialRange(1.5, 20), { start: 1.5, end: 4.5 });
  assert.deepEqual(initialRange(20, 20), { start: 19, end: 20 });
  assert.deepEqual(initialRange(0.2, 0.4), { start: 0, end: 0.4 });
});

test("manual corrections follow time order and preserve prior switches", () => {
  const initial = { ...initialHistory([original]).present, enabled: [false], audience: "Internal" };
  const inserted = changeManual(initial, undefined, manual);
  assert.deepEqual(inserted.enabled, [true, false]);
  const moved = changeManual(inserted, 0, { ...manual, start: 9, end: 10 });
  assert.deepEqual(moved.enabled, [false, true]);
  assert.equal(moved.chosen, 1);
  assert.equal(changeManual(moved, 0), moved);
  assert.deepEqual(changeManual(moved, 1), initial);
});

test("undo, redo and branch keep edits isolated per clip", () => {
  const history = initialHistory([original]);
  const added = record(history, changeManual(history.present, undefined, manual));
  const undone = stepHistory(added, "undo");
  assert.deepEqual(undone.present, history.present);
  assert.deepEqual(stepHistory(undone, "redo"), added);
  assert.equal(record(undone, { ...undone.present, enabled: [false] }).future.length, 0);
  assert.equal(initialHistory([]).past.length, 0);
});
