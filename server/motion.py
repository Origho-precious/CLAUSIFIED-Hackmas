"""Timed rectangles shared by the renderer and the independent MP4 checks."""

import math
from itertools import pairwise

from pydantic import BaseModel, ConfigDict, Field, model_validator

Box = tuple[int, int, int, int]


class Keyframe(BaseModel):
  model_config = ConfigDict(allow_inf_nan=False, extra="forbid")
  offset: float = Field(gt=0, le=1)
  box: Box


class Edit(BaseModel):
  model_config = ConfigDict(allow_inf_nan=False)
  start: float = Field(ge=0)
  end: float = Field(gt=0)
  box: Box | None = None
  # The initial rectangle lives in box. Relative offsets survive retiming.
  keyframes: list[Keyframe] = Field(default_factory=list, max_length=11)

  @model_validator(mode="after")
  def validate_span(self):
    if self.start >= self.end:
      raise ValueError("Invalid time interval")
    if self.keyframes:
      if not self.box or self.keyframes[-1].offset != 1:
        raise ValueError("A moving mask needs both endpoints.")
      previous = 0
      for frame in self.keyframes:
        if (frame.offset - previous) * (self.end - self.start) < 0.01 - 1e-8:
          raise ValueError("Keyframes must be ordered and at least 10 ms apart.")
        previous = frame.offset
    return self

  def points(self):
    if self.box:
      yield self.start, self.box
      for frame in self.keyframes:
        yield self.start + (self.end - self.start) * frame.offset, frame.box

  def box_at(self, time: float):
    for (start, a), (end, b) in pairwise(self.points()):
      if time <= end:
        t = max(0, (time - start) / (end - start))
        left, top, right, bottom = [v + (w - v) * t for v, w in zip(edges(a), edges(b))]
        x, y = math.floor(left + 1e-8), math.floor(top + 1e-8)
        return x, y, math.ceil(right - 1e-8) - x, math.ceil(bottom - 1e-8) - y
    return self.keyframes[-1].box if self.keyframes else self.box


def edges(box: Box):
  x, y, w, h = box
  return x, y, x + w, y + h


def commands(edit: Edit, target: str):
  # FFmpeg evaluates TI on each source frame, from 0 to 1 within this segment.
  # Round edges outwards so the moving rectangle never shrinks due to rounding.
  for (start, a), (end, b) in pairwise(edit.points()):
    left, top, right, bottom = [f"({v}+({w - v})*TI)" for v, w in zip(edges(a), edges(b))]
    x, y = f"floor({left}+1e-8)", f"floor({top}+1e-8)"
    values = [x, y, f"ceil({right}-1e-8)-{x}", f"ceil({bottom}-1e-8)-{y}"]
    instructions = ",".join(f"[expr] {target} {key} {value}" for key, value in zip("xywh", values))
    yield f"{start:.6f}-{end:.6f} {instructions};"
