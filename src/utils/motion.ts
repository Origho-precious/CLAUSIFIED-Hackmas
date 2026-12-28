import type { Finding, MaskKeyframe } from "../model";
import type { Box } from "./manual";

type Range = Pick<Finding, "start" | "end">;

export function offsetAt({ start, end }: Range, time: number) {
  if (!Number.isFinite(start + end) || start >= end) return 0;
  return Math.max(0, Math.min(1, (time - start) / (end - start)));
}

export function timeAt({ start, end }: Range, offset: number) {
  return start + (end - start) * offset;
}

// Round outwards in source pixels, matching the FFmpeg instructions in server/motion.py.
export function interpolate(start: Box, end: Box, t: number): Box {
  const edge = (a: number, b: number) => a + (b - a) * t;
  const x = Math.floor(edge(start[0], end[0]) + 1e-8);
  const y = Math.floor(edge(start[1], end[1]) + 1e-8);
  const right = Math.ceil(edge(start[0] + start[2], end[0] + end[2]) - 1e-8);
  const bottom = Math.ceil(edge(start[1] + start[3], end[1] + end[3]) - 1e-8);
  return [x, y, right - x, bottom - y];
}

export function boxAt(first: Box, frames: MaskKeyframe[] | undefined, offset: number): Box {
  if (!frames?.length || offset <= 0) return first;
  let previous = first;
  let from = 0;
  for (const frame of frames) {
    if (Math.abs(frame.offset - offset) < 1e-9) return frame.box;
    if (offset < frame.offset)
      return interpolate(previous, frame.box, (offset - from) / (frame.offset - from));
    previous = frame.box;
    from = frame.offset;
  }
  return previous;
}

export function previewBox(finding: Finding, time: number) {
  return finding.box && boxAt(finding.box, finding.keyframes, offsetAt(finding, time));
}

export function setPoint(points: MaskKeyframe[], offset: number, box: Box) {
  const existing = points.findIndex((p) => Math.abs(p.offset - offset) < 1e-9);
  if (existing >= 0) return points.map((p, i) => (i === existing ? { ...p, box } : p));
  return [...points, { offset, box }].sort((a, b) => a.offset - b.offset);
}
