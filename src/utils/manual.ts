import type { Audience, Clip, Finding } from "../model";

export type Box = NonNullable<Finding["box"]>;
export type Point = { x: number; y: number };
type Size = Pick<Clip, "width" | "height">;

function clamp(value: number, max: number) {
  return Math.max(0, Math.min(max, value));
}

export function pointInFrame(
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, "left" | "top" | "width" | "height">,
  size: Size,
): Point {
  return {
    x: clamp(((clientX - rect.left) * size.width) / rect.width, size.width),
    y: clamp(((clientY - rect.top) * size.height) / rect.height, size.height),
  };
}

export function drawBox(a: Point, b: Point): Box {
  const x = Math.floor(Math.min(a.x, b.x));
  const y = Math.floor(Math.min(a.y, b.y));
  return [x, y, Math.ceil(Math.max(a.x, b.x)) - x, Math.ceil(Math.max(a.y, b.y)) - y];
}

export function moveBox(box: Box, dx: number, dy: number, size: Size): Box {
  const [x, y, w, h] = box;
  return [
    clamp(Math.round(x + dx), size.width - w),
    clamp(Math.round(y + dy), size.height - h),
    w,
    h,
  ];
}

export function defaultBox(size: Size): Box {
  const w = Math.max(1, Math.round(size.width * 0.3));
  const h = Math.max(1, Math.round(size.height * 0.12));
  return [Math.floor((size.width - w) / 2), Math.floor((size.height - h) / 2), w, h];
}

export function validBox([x, y, w, h]: Box, size: Size) {
  return (
    [x, y, w, h].every(Number.isInteger) &&
    x >= 0 &&
    y >= 0 &&
    w > 0 &&
    h > 0 &&
    x + w <= size.width &&
    y + h <= size.height
  );
}

export function initialRange(time: number, duration: number) {
  const start = Math.min(
    Math.max(0, Number(time.toFixed(6))),
    Math.max(0, Math.floor((duration - 1) * 100) / 100),
  );
  return { start, end: Math.min(duration, Number((start + 3).toFixed(6))) };
}

export type Snapshot = {
  findings: Finding[];
  enabled: boolean[];
  audience: Audience;
  chosen: number;
};

export type History = { past: Snapshot[]; present: Snapshot; future: Snapshot[] };

export function initialHistory(findings: Finding[]): History {
  return {
    past: [],
    present: { findings, enabled: findings.map(() => true), audience: "Public", chosen: 0 },
    future: [],
  };
}

export function record(history: History, next: Snapshot): History {
  return { past: [...history.past.slice(-39), history.present], present: next, future: [] };
}

export function stepHistory(history: History, direction: "undo" | "redo"): History {
  const { past, present, future } = history;
  if (direction === "undo") {
    const previous = past.at(-1);
    return previous
      ? { past: past.slice(0, -1), present: previous, future: [present, ...future] }
      : history;
  }
  return future.length
    ? { past: [...past, present], present: future[0], future: future.slice(1) }
    : history;
}

// Keep each switch paired with its finding when a time change moves it in the list.
export function changeManual(
  current: Snapshot,
  index: number | undefined,
  edit?: Finding,
): Snapshot {
  if (index !== undefined && !current.findings[index]?.manual) return current;
  const pairs = current.findings
    .map((finding, i) => ({ finding, enabled: current.enabled[i] }))
    .filter((_, i) => i !== index);
  if (edit) pairs.push({ finding: edit, enabled: true });
  pairs.sort((a, b) => a.finding.start - b.finding.start);
  return {
    ...current,
    findings: pairs.map((p) => p.finding),
    enabled: pairs.map((p) => p.enabled),
    chosen: edit
      ? pairs.findIndex((p) => p.finding === edit)
      : Math.max(0, Math.min(current.chosen, pairs.length - 1)),
  };
}
