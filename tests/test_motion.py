import tempfile
import unittest
from pathlib import Path

from pydantic import ValidationError

from server.media import ffmpeg, render
from server.motion import Edit
from server.verification import VerificationError, covered_frames, verify_export

SOURCE = Path("public/sample.mp4")
PATH = Edit(
  start=1,
  end=5,
  box=(100, 100, 80, 40),
  keyframes=[
    {"offset": 0.5, "box": (500, 300, 120, 80)},
    {"offset": 1, "box": (300, 500, 80, 120)},
  ],
)


class MotionTest(unittest.TestCase):
  def setUp(self):
    self.source = Path(self.enterContext(tempfile.TemporaryDirectory())) / "clip.mp4"
    self.source.write_bytes(SOURCE.read_bytes())

  def test_interpolate_each_edge_and_hold_endpoints(self):
    self.assertEqual(PATH.box_at(0), PATH.box)
    self.assertEqual(PATH.box_at(2), (300, 200, 100, 60))
    self.assertEqual(PATH.box_at(3), (500, 300, 120, 80))
    self.assertEqual(PATH.box_at(4), (400, 400, 100, 100))
    self.assertEqual(PATH.box_at(6), (300, 500, 80, 120))

  def test_reject_malformed_keyframes(self):
    for offsets in [[0, 1], [0.4], [0.5, 0.5, 1], [0.7, 0.6, 1], [1.1], [0.9999, 1]]:
      with self.assertRaises(ValidationError):
        Edit(
          start=0, end=2, box=PATH.box, keyframes=[{"offset": k, "box": PATH.box} for k in offsets]
        )
    with self.assertRaises(ValidationError):
      Edit(start=0, end=2, keyframes=PATH.keyframes)
    with self.assertRaises(ValueError):
      render(
        self.source,
        [Edit(start=1, end=4, box=PATH.box, keyframes=[{"offset": 1, "box": (1430, 0, 50, 20)}])],
      )

  def test_render_moves_resizes_and_clears_previous_location(self):
    second = Edit(
      start=1, end=5, box=(900, 100, 60, 60), keyframes=[{"offset": 1, "box": (1100, 300, 60, 60)}]
    )
    output = render(self.source, [PATH, second])

    def pixels(t, x, y, w, h):
      return ffmpeg(
        output,
        "-ss",
        str(t),
        "-frames:v",
        "1",
        "-vf",
        f"crop={w}:{h}:{x}:{y}",
        "-pix_fmt",
        "gray",
        "-f",
        "rawvideo",
        "pipe:1",
      )

    for t, x, y, w, h in [
      (1, 100, 100, 80, 40),
      (2, 300, 200, 100, 60),
      (3, 500, 300, 120, 80),
      (4, 400, 400, 100, 100),
      (3, 1000, 200, 60, 60),
    ]:
      self.assertLess(max(pixels(t, x + 6, y + 6, w - 12, h - 12)), 25)
    for t in (0.5, 2, 5.5):
      self.assertGreater(max(pixels(t, 110, 110, 60, 20)), 30)

  def test_verifies_encoded_path_including_ends(self):
    output = render(self.source, [PATH])
    report = verify_export(output, [PATH])
    self.assertEqual(report["movingMasks"], 1)
    self.assertEqual(report["motionSamples"], 40)
    self.assertEqual(report["maskedFrames"], 40)
    self.assertEqual(report["masks"], 1)

  def test_reject_frozen_mask_even_when_midpoint_is_black(self):
    frozen = Edit(start=1, end=5, box=PATH.box_at(3))
    output = render(self.source, [frozen])
    with self.assertRaisesRegex(VerificationError, "Mask check failed"):
      verify_export(output, [PATH])

  def test_variable_rate_verification_uses_real_timestamps(self):
    times = [0, 0.9, 1.02, 2.06, 2.45, 3.9, 4.66, 5, 6]
    self.assertEqual(list(covered_frames(PATH, times)), [2, 3, 4, 5, 6])
    self.assertEqual(
      list(covered_frames(Edit(start=1, end=5, box=PATH.box), times)), [2, 3, 4, 5, 6, 7]
    )
