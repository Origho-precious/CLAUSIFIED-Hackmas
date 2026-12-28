"""Suggest editable positions for one distinctive, roughly constant-size subject."""

import math
from itertools import pairwise

import cv2
import numpy as np
from pydantic import BaseModel, ConfigDict, Field

from .media import ffmpeg, probe
from .motion import Box

cv2.setNumThreads(1)
FPS = 24


class Correction(BaseModel):
  model_config = ConfigDict(extra="forbid", strict=True)
  frame: int = Field(gt=0)
  box: Box


class Selection(BaseModel):
  model_config = ConfigDict(allow_inf_nan=False, extra="forbid", strict=True)
  start: float = Field(ge=0)
  end: float = Field(gt=0)
  box: Box
  limit: int = Field(ge=2, le=12)
  corrections: list[Correction] = Field(default_factory=list, max_length=4)


class TrackingError(ValueError):
  pass


class SubjectLost(TrackingError):
  def __init__(self, frame, time, box):
    super().__init__(f"Lost or ambiguous subject at {time:.3f}s.")
    self.loss = {"frame": frame, "time": time, "box": box}


def locate(frame, seed, x, y):
  h, w = seed.shape
  left, top = max(0, x - 48), max(0, y - 48)
  region = frame[top : y + h + 48, left : x + w + 48]
  scores = cv2.matchTemplate(region, seed, cv2.TM_CCOEFF_NORMED)
  _, peak, _, (u, v) = cv2.minMaxLoc(scores)
  # Ignore neighboring pixels of this peak, but reject competing copies.
  dx, dy = max(4, w // 3), max(4, h // 3)
  scores[max(0, v - dy) : v + dy + 1, max(0, u - dx) : u + dx + 1] = -1
  if peak < 0.72 or scores.max() > peak - 0.07:
    return None
  return left + u, top + v


def simplify(samples, limit, pinned=()):
  """Insert the worst missed position until linear playback fits the samples."""
  keep = sorted({0, len(samples) - 1, *pinned})
  if len(keep) > limit:
    raise TrackingError("Too many corrections for this path. Track a shorter interval.")
  while True:
    worst, index = 0, 0
    for i, j in pairwise(keep):
      a, *start = samples[i]
      b, *end = samples[j]
      for k in range(i + 1, j):
        time, *point = samples[k]
        t = (time - a) / (b - a)
        error = max(abs(p - x - (u - x) * t) for p, x, u in zip(point, start, end))
        if error > worst:
          worst, index = error, k
    if worst <= 4:
      return [samples[i] for i in keep]
    if len(keep) == limit:
      raise TrackingError("Too many turns. Track a shorter interval or place positions manually.")
    keep.append(index)
    keep.sort()


def track(path, selection: Selection):
  seconds = selection.end - selection.start
  if not 0.25 - 1e-8 <= seconds <= 12:
    raise TrackingError("Track between 0.25 and 12 seconds at a time.")
  meta = probe(path)
  width, height = meta["width"], meta["height"]
  if selection.end > meta["duration"]:
    raise TrackingError("Keep the selection inside the clip.")
  scale = min(1, 960 / max(width, height))
  cols, rows = round(width * scale), round(height * scale)
  sx, sy = cols / width, rows / height
  count = math.ceil(seconds * FPS - 1e-8)
  anchors = {0: selection.box}
  previous = 0
  for correction in selection.corrections:
    if not previous < correction.frame < count:
      raise TrackingError("Corrections must follow the subject in order within the interval.")
    anchors[correction.frame] = correction.box
    previous = correction.frame
  for x, y, w, h in anchors.values():
    if min(x, y) < 0 or min(w, h) <= 0 or x + w > width or y + h > height:
      raise TrackingError("Keep the selection inside the clip.")
    sw, sh = round((x + w) * sx) - round(x * sx), round((y + h) * sy) - round(y * sy)
    if min(sw, sh) < 10 or sw * sh > 90000:
      raise TrackingError(
        "Select a distinctive detail at least 10 tracking pixels wide and tall. Avoid large regions."
      )

  # Match the visible frame at start, then sample strictly before the exclusive end.
  raw = path.parent / "tracking.gray"
  ffmpeg(
    path,
    "-an",
    "-vf",
    f"setpts=PTS-{selection.start:.8f}/TB,fps={FPS}:start_time=0:round=up,scale={cols}:{rows}:flags=area,format=gray",
    "-frames:v",
    str(count),
    "-f",
    "rawvideo",
    str(raw),
  )
  if raw.stat().st_size != count * rows * cols:
    raise TrackingError("Missing video frames. Try ending the interval earlier.")
  frames = np.memmap(raw, dtype=np.uint8, mode="r", shape=(count, rows, cols))
  samples = []
  pinned = set()
  step = 0
  for i, frame in enumerate(frames):
    if i in anchors:
      x, y, w, h = anchors[i]
      u, v = round(x * sx), round(y * sy)
      right, bottom = round((x + w) * sx), round((y + h) * sy)
      seed = frame[v:bottom, u:right].copy()
      if seed.std() < 7:
        raise TrackingError("Include a distinctive edge or text in the selected box.")
      prev = (u, v)
      if i:
        # Keep the two sides of the correction. A jump is not normal velocity.
        pinned.update([i - 1, i])
    match = locate(frame, seed, *prev)
    if match is None:
      when = selection.start + i / FPS
      if i in anchors or len(selection.corrections) >= 4:
        raise TrackingError(
          f"Ambiguous subject at {when:.3f}s. Choose another detail or shorten the interval."
        )
      _, left, top, right, bottom = samples[-1]
      raise SubjectLost(i, when, (left, top, right - left, bottom - top))
    prev = match
    left = min(width - w, max(0, round((match[0] - u) / sx) + x))
    top = min(height - h, max(0, round((match[1] - v) / sy) + y))
    if i not in anchors:
      step = max(step, abs(left - samples[-1][1]), abs(top - samples[-1][2]))
    samples.append((i / FPS, left, top, left + w, top + h))
  samples.append((seconds, *samples[-1][1:]))
  # Cover either one sampled step or the allowed four-pixel fit error
  # plus two pixels of scaling uncertainty, whichever is larger.
  pad = max(6, step)
  points = []
  for time, left, top, right, bottom in simplify(samples, selection.limit, pinned):
    if seconds - time < 0.01 - 1e-8 and time != seconds:
      raise TrackingError("Adjust the end time slightly and track again.")
    x0, y0 = max(0, left - pad), max(0, top - pad)
    box = [x0, y0, min(width, right + pad) - x0, min(height, bottom + pad) - y0]
    points.append({"offset": time / seconds, "box": box})
  return {"points": points, "samples": count}
