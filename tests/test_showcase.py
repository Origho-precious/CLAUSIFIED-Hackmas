"""Recheck the exact fictional MP4s used in the public comparison."""

import json
import unittest
from pathlib import Path

import cv2

from scripts.verify_tracking import check_pixels
from server.motion import Edit
from server.verification import verify_export

EXPORTS = Path(__file__).resolve().parents[1] / "demo" / "exports"


class ShowcaseTest(unittest.TestCase):
  def test_public_export_receipts(self):
    edits = json.loads((EXPORTS / "edits.json").read_text())
    receipts = json.loads((EXPORTS / "checks.json").read_text())
    self.assertEqual(set(edits), {"walkthrough", "internal", "email", "pin"})
    for clip, entries in edits.items():
      with self.subTest(clip=clip):
        masks = [Edit.model_validate(item) for item in entries]
        self.assertEqual(verify_export(EXPORTS / f"{clip}.mp4", masks), receipts[clip])

  def test_moving_pin_and_visible_reference(self):
    check_pixels(EXPORTS / "pin.mp4")

  def test_saved_phrase_depends_on_audience(self):
    # Check the actual words at 11s independently of the export rectangles.
    for name, visible in [("walkthrough", False), ("internal", True)]:
      with self.subTest(name=name):
        video = cv2.VideoCapture(str(EXPORTS / f"{name}.mp4"))
        try:
          video.set(cv2.CAP_PROP_POS_MSEC, 11000)
          ok, frame = video.read()
          self.assertTrue(ok)
          gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
          phrase = gray[342:372, 270:628]
          if visible:
            self.assertGreater(phrase.max(), 120)
          else:
            self.assertLess(phrase.max(), 25)
          self.assertGreater(gray[397:433, 270:500].max(), 145)
        finally:
          video.release()
