import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from server.media import analyze, render
from server.motion import Edit
from server.sampling import MAX_EXTRA, plan
from server.verification import verify_export

SOURCE = Path("public/flash-demo.mp4")


class SamplingTest(unittest.TestCase):
  def setUp(self):
    self.path = Path(self.enterContext(tempfile.TemporaryDirectory())) / "clip"
    self.path.write_bytes(SOURCE.read_bytes())

  def test_one_frame_exposure_is_located_and_masked(self):
    result = analyze(self.path, "", False)
    self.assertNotIn("alex@", json.dumps(result))
    self.assertEqual(result["visualScan"]["mode"], "adaptive")
    self.assertGreaterEqual(result["visualScan"]["extra"], 1)
    self.assertEqual(len(result["findings"]), 1)
    finding = result["findings"][0]
    self.assertEqual(finding["kind"], "Email address")
    self.assertEqual(finding["seenAt"], 1.5)
    self.assertLess(finding["start"], 1.5)
    self.assertGreater(finding["end"], 1.5 + 1 / 24)
    edits = [Edit.model_validate(finding)]
    report = verify_export(render(self.path, edits), edits)
    self.assertEqual(report["maskedFrames"], 6)

  def test_regular_fallback_misses_the_flash_but_keeps_scanning(self):
    with patch("server.media.transitions", return_value=None):
      result = analyze(self.path, "", False)
    self.assertEqual(result["visualScan"]["mode"], "regular")
    self.assertEqual(result["findings"], [])

  def test_brief_states_between_irregular_frames_and_at_end(self):
    times = [0, 0.12, 0.34, 0.43, 0.97, 1.5, 1.7]
    samples, skipped = plan(times, 1.9, {2: 55, 3: 67, 5: 75})
    self.assertEqual(skipped, 0)
    self.assertEqual([s.index for s in samples], [0, 2, 4, 5])
    self.assertEqual(samples[1].seen_at, 0.34)
    self.assertEqual(samples[-1].end, 1.9)

  def test_skip_excess_motion_without_losing_whole_seconds(self):
    times = [i / 30 for i in range(90)]
    samples, skipped = plan(times, 3, {i: 100 + i for i in range(1, len(times))})
    self.assertEqual(len(samples), 3 + MAX_EXTRA)
    self.assertEqual(skipped, 90 - 3 - MAX_EXTRA)
    self.assertEqual([s.index for s in samples if s.seen_at is None], [0, 30, 60])
    self.assertEqual(samples[-1].index, 89)
