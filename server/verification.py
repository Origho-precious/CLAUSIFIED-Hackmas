"""Check the encoded MP4 independently of the preview and filter instructions."""

import hashlib
import subprocess
import sys
from array import array
from bisect import bisect_left, bisect_right
from collections import defaultdict
from pathlib import Path
from threading import Timer

import numpy as np

from .media import Edit, ffmpeg, ffmpeg_command, frame_info, probe


class VerificationError(Exception):
  pass


def covered_frames(mask: Edit, times: list[float]):
  # Match the six-decimal bounds in render(). Fixed masks use between()
  # including the end. Moving paths use an exclusive end.
  first = bisect_left(times, round(mask.start, 6))
  stop = bisect_left if mask.keyframes else bisect_right
  end = stop(times, round(mask.end, 6))
  if first >= end:
    raise VerificationError("A mask is too brief to check. Extend its time range.")
  return range(first, end)


def check_region(frame, mask, time):
  x, y, w, h = mask.box_at(time)
  height, width = frame.shape
  if min(x, y) < 0 or x + w > width or y + h > height:
    raise VerificationError("Mask outside the exported frame.")
  # Ignore edge ringing and allow minor codec noise inside an opaque rectangle.
  inset = min(4, (min(w, h) - 1) // 2)
  region = frame[y + inset : y + h - inset, x + inset : x + w - inset]
  if not region.size or np.count_nonzero(region >= 25) > region.size * 0.005:
    raise VerificationError(f"Mask check failed at {time:.3f}s. Review the clip before sharing.")


def check_masks(path: Path, masks: list[Edit]):
  width, height, times = frame_info(path)
  starts = defaultdict(list)
  stops = defaultdict(list)
  motion_samples = 0
  for i, mask in enumerate(masks):
    span = covered_frames(mask, times)
    starts[span.start].append(i)
    stops[span.stop].append(i)
    if mask.keyframes:
      motion_samples += len(span)

  # Stream the encoded output once. Keep only one frame and the active masks
  # in memory, even when many masks overlap on a long recording.
  cmd = ffmpeg_command(
    path,
    "-map",
    "0:v:0",
    "-an",
    "-pix_fmt",
    "gray",
    "-fps_mode",
    "passthrough",
    "-f",
    "rawvideo",
    "pipe:1",
  )
  active = set()
  masked_frames = 0
  with subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as decoder:
    timer = Timer(90, decoder.kill)
    timer.start()
    try:
      for i, time in enumerate(times):
        data = decoder.stdout.read(width * height)
        if len(data) != width * height:
          raise VerificationError("An exported frame could not be decoded.")
        active.difference_update(stops.get(i, ()))
        active.update(starts.get(i, ()))
        if active:
          masked_frames += 1
          frame = np.frombuffer(data, dtype=np.uint8).reshape(height, width)
          for index in active:
            check_region(frame, masks[index], time)
      if decoder.stdout.read(1) or decoder.wait() != 0:
        raise VerificationError("Could not confirm the exported frame count.")
    finally:
      timer.cancel()
      if decoder.poll() is None:
        decoder.kill()
  return masked_frames, motion_samples


def check_mutes(path: Path, mutes: list[Edit]):
  rate = 16000
  audio = array("h", ffmpeg(path, "-vn", "-ac", "2", "-ar", str(rate), "-f", "s16le", "pipe:1"))
  if sys.byteorder != "little":
    audio.byteswap()
  for edit in mutes:
    start, end = int(edit.start * rate) * 2, int(edit.end * rate) * 2
    # A muxed audio stream may end before the last video frame.
    samples = audio[start:end]
    if not samples or max(map(abs, samples)) > 96:
      raise VerificationError(
        f"Audio check failed at {edit.start:.2f}s. Review the clip before sharing."
      )


def verify_export(path: Path, edits: list[Edit]):
  masks = [edit for edit in edits if edit.box is not None]
  mutes = [edit for edit in edits if edit.box is None]
  masked_frames, motion_samples = check_masks(path, masks) if masks else (0, 0)
  if mutes:
    if not probe(path)["audio"]:
      raise VerificationError("No audio track was available to check.")
    check_mutes(path, mutes)
  with path.open("rb") as file:
    digest = hashlib.file_digest(file, "sha256").hexdigest()
  report = {
    "maskedFrames": masked_frames,
    "masks": len(masks),
    "mutes": len(mutes),
    "sha256": digest,
  }
  if motion_samples:
    report.update(movingMasks=sum(bool(m.keyframes) for m in masks), motionSamples=motion_samples)
  return report
