import { File } from "node:buffer";
import { URL } from "node:url";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  saveDraft,
  readDraft,
  deleteDraft,
  fingerprint,
  resumeDraft,
} from "../src/utils/drafts.ts";

const file = new File(["demo-content"], "confidential.mov");
const digest = await fingerprint(file);
const clip = {
  file,
  name: file.name,
  url: "blob:local",
  width: 320,
  height: 200,
  duration: 3,
  audio: true,
  frameTimes: [0, 0.04, 0.085],
};
const review = {
  audience: "Internal",
  chosen: 1,
  enabled: [false, true],
  findings: [
    { start: 0, end: 2, kind: "Spoken saved phrase", protectFor: ["Public"], text: "private word" },
    {
      start: 1,
      end: 3,
      kind: "Moving mask",
      manual: true,
      box: [20, 10, 70, 22],
      keyframes: [{ offset: 1, box: [112, 65, 70, 22] }],
    },
  ],
};
let slot;
globalThis.localStorage = {
  getItem: () => slot,
  setItem: (_, data) => {
    slot = data;
  },
  removeItem: () => {
    slot = null;
  },
};

test("save only review data, restore positions, switches and playback, and forget", async () => {
  const draft = saveDraft(clip, review, 1.24, digest);
  assert.doesNotMatch(slot, /confidential|demo-content|blob:|private word/);
  assert.deepEqual(readDraft(), draft);
  assert.equal(draft.playhead, 1.24);
  assert.equal(draft.audience, review.audience);
  assert.deepEqual(draft.enabled, review.enabled);
  assert.equal(draft.chosen, 1);
  assert.deepEqual(draft.findings[1], review.findings[1]);
  const restored = await resumeDraft(draft, new File(["demo-content"], "renamed.mp4"));
  assert.deepEqual(restored.findings, draft.findings);
  assert.deepEqual(restored.frameTimes, clip.frameTimes);
  URL.revokeObjectURL(restored.url);
  deleteDraft();
  assert.equal(readDraft(), null);
});
test("reject a different clip with the same name and length", async () => {
  const draft = saveDraft(clip, review, 1, digest);
  await assert.rejects(resumeDraft(draft, new File(["demo-contenT"], file.name)), /differs/);
});
test("reject damaged, oversized and unsupported drafts", () => {
  const draft = saveDraft(clip, review, 1, digest);
  for (const patch of [
    { version: 2 },
    { width: 50 },
    { frameTimes: [0, 0.1, 0.01] },
    { playhead: 5 },
    { chosen: 2 },
    { enabled: [] },
    { duration: 2 },
    {
      findings: [
        review.findings[0],
        { ...review.findings[1], keyframes: [{ offset: 0.7, box: [1, 1, 1, 1] }] },
      ],
    },
  ]) {
    slot = JSON.stringify({ ...draft, ...patch });
    assert.equal(readDraft(), "invalid");
  }
  slot = "{";
  assert.equal(readDraft(), "invalid");
  slot = " ".repeat(320001);
  assert.equal(readDraft(), "invalid");
});
test("surface blocked browser storage", () => {
  const original = globalThis.localStorage;
  try {
    const fail = () => {
      throw Error();
    };
    globalThis.localStorage = { getItem: fail, setItem: fail, removeItem: fail };
    assert.equal(readDraft(), "unavailable");
    assert.throws(() => saveDraft(clip, review, 1, digest), /permissions/);
    assert.throws(deleteDraft, /blocked/);
  } finally {
    globalThis.localStorage = original;
  }
});

test("retain brief exposures in a draft and refuse out-of-range jump times", async () => {
  const visualScan = { mode: "adaptive", extra: 1, skipped: 0 };
  const finding = {
    kind: "Email address",
    seenAt: 1.5,
    start: 1.38,
    end: 1.661667,
    box: [10, 20, 100, 40],
  };
  const snapshot = { ...review, chosen: 0, enabled: [true], findings: [finding] };
  const saved = saveDraft({ ...clip, visualScan, demo: "flash" }, snapshot, 1.5, digest);
  const restored = await resumeDraft(saved, file);
  assert.equal(restored.demo, "flash");
  assert.equal(restored.findings[0].seenAt, 1.5);
  assert.deepEqual(restored.visualScan, visualScan);
  URL.revokeObjectURL(restored.url);
  slot = JSON.stringify({ ...saved, findings: [{ ...finding, seenAt: 2 }] });
  assert.equal(readDraft(), "invalid");
  deleteDraft();
});
