import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx

from server.app import app
from server.media import Edit, ffmpeg, render
from server.verification import VerificationError, verify_export

SOURCE = Path("public/sample.mp4")
MASK = Edit(start=0, end=6.5, box=(394, 390, 481, 50))
MUTE = Edit(start=9.5, end=13.5)


class VerificationTest(unittest.TestCase):
  def test_verify_quarter_second_correction_with_manual_mute(self):
    edits = [Edit(start=2.25, end=2.5, box=(256, 449, 264, 49)), Edit(start=2.45, end=3.7)]
    with tempfile.TemporaryDirectory() as folder:
      source = Path(folder) / "walkthrough.mp4"
      source.write_bytes(SOURCE.read_bytes())
      output = render(source, edits)
      report = verify_export(output, edits)
      self.assertEqual((report["masks"], report["mutes"]), (1, 1))

  def test_inclusive_decimal_endpoint_covers_the_10_100_frame(self):
    with tempfile.TemporaryDirectory() as folder:
      path = Path(folder) / "example.mp4"
      path.write_bytes(SOURCE.read_bytes())
      mask = Edit(start=6, end=10.1, box=(360, 390, 328, 50))
      output = render(path, [mask])
      self.assertEqual(verify_export(output, [mask])["maskedFrames"], 42)
      # The next frame should remain visible.
      pixels = ffmpeg(
        output,
        "-ss",
        "10.2",
        "-frames:v",
        "1",
        "-vf",
        "crop=300:30:370:400",
        "-pix_fmt",
        "gray",
        "-f",
        "rawvideo",
        "pipe:1",
      )
      self.assertGreater(max(pixels), 30)

  def test_single_exposed_frame_between_old_samples_is_rejected(self):
    with tempfile.TemporaryDirectory() as folder:
      output = Path(folder) / "gap.mp4"
      ffmpeg(
        SOURCE,
        "-an",
        "-vf",
        "drawbox=x=394:y=390:w=481:h=50:color=black:t=fill:enable='not(eq(n,17))'",
        "-t",
        "7",
        str(output),
      )
      with self.assertRaisesRegex(VerificationError, r"failed at 1\.700s"):
        verify_export(output, [MASK])
      moving = Edit(start=0, end=6.5, box=MASK.box, keyframes=[{"offset": 1, "box": MASK.box}])
      with self.assertRaisesRegex(VerificationError, r"failed at 1\.700s"):
        verify_export(output, [moving])

  def test_overlapping_masks_count_each_video_frame_once(self):
    with tempfile.TemporaryDirectory() as folder:
      path = Path(folder) / "source.mp4"
      path.write_bytes(SOURCE.read_bytes())
      overlay = Edit(start=6, end=7, box=(100, 100, 70, 70))
      edits = [MASK, overlay]
      report = verify_export(render(path, edits), edits)
      self.assertEqual(report["maskedFrames"], 71)
      self.assertEqual(report["masks"], 2)

  def test_reject_visible_unmasked_frame(self):
    with tempfile.TemporaryDirectory() as folder:
      path = Path(folder) / "original.mp4"
      path.write_bytes(SOURCE.read_bytes())
      with self.assertRaisesRegex(VerificationError, "Mask check failed"):
        verify_export(path, [MASK])

  def test_reject_unmuted_speech(self):
    with self.assertRaisesRegex(VerificationError, "Audio check failed"):
      verify_export(SOURCE, [MUTE])

  def test_no_checks_for_unedited_video(self):
    report = verify_export(SOURCE, [])
    self.assertEqual(report["masks"] + report["mutes"], 0)


class VerificationGateTest(unittest.IsolatedAsyncioTestCase):
  async def test_failure_withholds_video(self):
    with patch("server.app.render", return_value=SOURCE):
      async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
      ) as client:
        result = await client.post(
          "/api/export",
          headers={"X-Clausified": "studio"},
          files={"video": ("a.mp4", b"any")},
          data={"edits": json.dumps([MUTE.model_dump()])},
        )
        self.assertEqual(result.status_code, 422)
        self.assertIn("Audio check failed", result.json()["detail"])
        self.assertNotIn("X-Clausified-Checks", result.headers)
