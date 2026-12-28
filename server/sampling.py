"""Choose extra OCR frames for screen states missed by the one-second scan."""

import math
import subprocess
from bisect import bisect_right
from dataclasses import dataclass
from itertools import pairwise
from threading import Timer

import cv2
import numpy as np

MAX_EXTRA = 24
SIZE = 256 * 144


@dataclass(frozen=True)
class Sample:
  index: int
  start: float
  end: float
  seen_at: float | None = None


def transitions(command, count):
  # Compare small luminance frames in presentation order. Never buffer the
  # recording in memory or retain an image beyond this scan.
  args = [
    *command,
    "-map",
    "0:v:0",
    "-an",
    "-vf",
    "scale=256:144:flags=area,format=gray",
    "-fps_mode",
    "passthrough",
    "-f",
    "rawvideo",
    "pipe:1",
  ]
  with subprocess.Popen(args, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as process:
    timer = Timer(90, process.kill)
    timer.start()
    try:
      previous = None
      changes = {}
      for index in range(count):
        raw = process.stdout.read(SIZE)
        if len(raw) != SIZE:
          return None
        frame = np.frombuffer(raw, np.uint8)
        if previous is not None:
          score = int(np.count_nonzero(cv2.absdiff(frame, previous) > 16))
          if score >= 32:
            changes[index] = score
        previous = frame
      if process.stdout.read(1) or process.wait() != 0:
        return None
      return changes
    finally:
      timer.cancel()
      if process.poll() is None:
        process.kill()


def plan(times, duration, changes):
  # Always keep the frame visible at each whole second, even during motion.
  regular = {}
  for second in range(math.ceil(duration)):
    index = max(0, bisect_right(times, second) - 1)
    start = regular[index].start if index in regular else max(0, second - 1)
    regular[index] = Sample(index, start, min(duration, second + 1.1))

  # An intervening state may last just one frame. Rank by the smaller of the
  # arrival and departure changes to prioritize distinct, short-lived popups.
  candidates = []
  for first, stop in pairwise([0, *sorted(changes), len(times)]):
    if any(first <= index < stop for index in regular):
      continue
    index = (first + stop - 1) // 2
    end = times[stop] if stop < len(times) else duration
    score = min(changes[first], changes.get(stop, changes[first]))
    sample = Sample(index, max(0, times[first] - 0.12), min(duration, end + 0.12), times[index])
    candidates.append((score, sample))
  candidates.sort(key=lambda pair: pair[0], reverse=True)
  extras = [sample for _, sample in candidates[:MAX_EXTRA]]
  return sorted([*regular.values(), *extras], key=lambda s: s.index), len(candidates) - len(extras)
