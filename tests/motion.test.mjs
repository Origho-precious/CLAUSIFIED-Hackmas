import test from "node:test";
import assert from "node:assert/strict";
import { boxAt, offsetAt, timeAt, previewBox, setPoint } from "../src/utils/motion.ts";

const first = [100, 100, 80, 40];
const path = {
  start: 1,
  end: 5,
  box: first,
  keyframes: [
    { offset: 0.5, box: [500, 300, 120, 80] },
    { offset: 1, box: [300, 500, 80, 120] },
  ],
};

test("the preview matches renderer coordinates on both sides of a turn", () => {
  assert.deepEqual(previewBox(path, 0), first);
  assert.deepEqual(previewBox(path, 2), [300, 200, 100, 60]);
  assert.deepEqual(previewBox(path, 3), [500, 300, 120, 80]);
  assert.deepEqual(previewBox(path, 4), [400, 400, 100, 100]);
  assert.deepEqual(previewBox(path, 6), [300, 500, 80, 120]);
});

test("outward rounding covers partial pixels, including reverse motion", () => {
  assert.deepEqual(boxAt([3, 4, 8, 9], [{ offset: 1, box: [0, 1, 8, 9] }], 0.5), [1, 2, 9, 10]);
  assert.deepEqual(previewBox({ box: first, start: 0, end: 1 }, 0.2), first);
  assert.equal(previewBox({ start: 0, end: 1 }, 0.2), undefined);
});

test("retiming preserves relative keyframes and updates are immutable", () => {
  const range = { start: 1.4, end: 8.9 };
  const points = setPoint(path.keyframes, 0.3, first);
  const next = setPoint(points, offsetAt(range, timeAt(range, 0.3)), [50, 50, 50, 50]);
  assert.equal(next.length, 3);
  assert.deepEqual(points[0].box, first);
  assert.deepEqual(
    next.map((p) => p.offset),
    [0.3, 0.5, 1],
  );
  assert.equal(path.keyframes.length, 2);
  assert.equal(offsetAt({ start: 0, end: NaN }, 1), 0);
});
