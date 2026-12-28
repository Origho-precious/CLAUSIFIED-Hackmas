import { useState } from "react";
import { type Clip, type Finding, type MaskKeyframe } from "../model";
import { type Box, defaultBox, validBox } from "../utils/manual";
import { boxAt, offsetAt, setPoint } from "../utils/motion";

export function useMaskPath(
  clip: Clip,
  current: Finding | undefined,
  span: { start: number; end: number },
  time: number,
) {
  const [moving, setMoving] = useState(!!current?.keyframes?.length);
  const [points, setPoints] = useState<MaskKeyframe[]>(() => {
    const box = current?.box ?? defaultBox(clip);
    return [{ offset: 0, box }, ...(current?.keyframes ?? [])];
  });
  const offset = moving ? offsetAt(span, time) : 0;
  const first = points[0].box;
  const rest = points.slice(1);
  const index = points.findIndex((p) => Math.abs(p.offset - offset) < 1e-9);
  const box = boxAt(first, rest, offset);
  const seconds = span.end - span.start;
  const otherPoints = clip.findings.reduce(
    (sum, f) => sum + (f === current ? 0 : (f.keyframes?.length ?? 0)),
    0,
  );
  const limit = Math.min(12, 301 - otherPoints);
  const spaced = points.every((p) => Math.abs(p.offset - offset) * seconds >= 0.01 - 1e-8);
  const canAdd = index === -1 && points.length < limit && spaced;
  const invalid = (moving ? points : points.slice(0, 1)).findIndex((p) => !validBox(p.box, clip));
  const error =
    invalid >= 0
      ? (moving ? `Check the pixel values at position ${invalid + 1}. ` : "") +
        "Keep the entire mask inside the frame using whole pixels."
      : moving &&
          points.some((p, i) => i > 0 && (p.offset - points[i - 1].offset) * seconds < 0.01 - 1e-8)
        ? "Leave at least 0.01 seconds between positions. Extend the interval or remove a point."
        : "";

  function change(next: Box) {
    if (index >= 0 || canAdd) setPoints((previous) => setPoint(previous, offset, next));
  }

  function toggle() {
    if (!moving && points.length === 1) setPoints([...points, { offset: 1, box: first }]);
    setMoving(!moving);
  }

  function remove() {
    if (index > 0 && index < points.length - 1) setPoints(points.filter((_, i) => i !== index));
  }

  return {
    moving,
    toggle,
    replace(next: MaskKeyframe[], animate: boolean) {
      setPoints(next);
      setMoving(animate);
    },
    points,
    box,
    change,
    index,
    remove,
    canAdd,
    error,
    limit,
    geometry: moving ? { box: first, keyframes: rest } : { box: first },
  };
}
