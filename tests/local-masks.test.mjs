import test from "node:test";
import assert from "node:assert/strict";
import { classify, collect, paddedBox, samples } from "../src/showcase/masks.ts";

test("local detector handles sensitive labels and user phrases", () => {
  for (const [input, kind] of [
    ["me @ example.com", "Email"],
    ["API_KEY = demo", "Credential"],
    ["Call +1 (415) 555-0199", "Phone"],
    ["£9,200", "Amount"],
    ["PREVIEW environment", "Private phrase"],
    ["home screen", undefined],
  ]) {
    assert.equal(classify(input, "Preview   Environment"), kind);
  }
  assert.equal(classify("normal", "  "), undefined);
});
test("sample the flash at 1.5s without seeking beyond the clip", () => {
  assert.deepEqual(samples(1.52), [0, 0.5, 1, 1.5]);
  assert.deepEqual(samples(0.5), [0]);
});
test("keep padded boxes inside the frame, merging jitter without losing coverage", () => {
  assert.deepEqual(paddedBox([2, 1, 92, 77], 100, 80), [0, 0, 100, 80]);
  const masks = [];
  for (const box of [
    [20, 25, 70, 40],
    [16, 28, 70, 40],
    [2, 84, 40, 9],
  ])
    collect(masks, { kind: "Email", box, at: 0 });
  assert.deepEqual(
    masks.map((m) => m.box),
    [
      [16, 25, 74, 43],
      [2, 84, 40, 9],
    ],
  );
});
