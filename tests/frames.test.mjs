import test from "node:test";
import assert from "node:assert/strict";
import { frameWindow, timestamps } from "../src/utils/frames.ts";

test("step through irregular frame times, never jump beyond the end", () => {
  const times = [0, 0.04, 0.085, 0.19, 0.21];
  assert.deepEqual(frameWindow(times, 0, 0, 0.3), { index: 0, previous: undefined, next: 0.04 });
  assert.deepEqual(frameWindow(times, 0.08, 0, 0.3), { index: 1, previous: 0, next: 0.085 });
  assert.deepEqual(frameWindow(times, 0.085, 0, 0.3), { index: 2, previous: 0.04, next: 0.19 });
  assert.deepEqual(frameWindow(times, 0.3, 0, 0.3), { index: 4, previous: 0.19, next: undefined });
});
test("a moving mask starts mid-frame and ends before the next scene", () => {
  const times = [0, 0.03, 0.12, 0.22, 0.25];
  assert.deepEqual(frameWindow(times, 0.12, 0.07, 0.22), {
    index: 2,
    previous: 0.07,
    next: undefined,
  });
  assert.deepEqual(frameWindow(times, 0.22, 0.07, 0.22), {
    index: 2,
    previous: 0.07,
    next: undefined,
  });
});
test("bundled samples have known timelines and unknown uploads never guess a rate", () => {
  assert.equal(timestamps({}).length, 200);
  assert.equal(timestamps({ demo: "tracking" })[72], 3);
  assert.deepEqual(timestamps({ file: {} }), []);
});
