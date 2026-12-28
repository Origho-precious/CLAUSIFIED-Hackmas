import json
import unittest

import httpx
import numpy as np

from scripts.verify_tracking import DEMO, SEED, check_pixels, exercise
from server.app import app
from server.motion import Edit, edges
from server.tracking import TrackingError, locate, simplify


class TrackingTest(unittest.IsolatedAsyncioTestCase):
  async def asyncSetUp(self):
    self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")
    self.addAsyncCleanup(self.client.aclose)

  async def request(self, **overrides):
    return await self.client.post(
      "/api/track",
      files={"video": DEMO.read_bytes()},
      headers={"X-Clausified": "studio"},
      data={"selection": json.dumps(SEED | overrides)},
    )

  async def test_covers_the_moving_code_for_every_frame_including_the_turn(self):
    response = await self.request()
    self.assertEqual(response.status_code, 200, response.text)
    result = response.json()
    self.assertEqual(result["samples"], 144)
    first, *rest = result["points"]
    self.assertEqual(first["offset"], 0)
    self.assertLessEqual(len(rest), 11)
    edit = Edit(start=0, end=6, box=first["box"], keyframes=rest)
    positions = [(730, 322), (984, 518), (1006, 296)]
    for n in range(144):
      i, frame = divmod(n, 72)
      x, y = [round(a + (b - a) * frame / 72) for a, b in zip(positions[i], positions[i + 1])]
      lft, top, right, bottom = edges(edit.box_at(n / 24))
      self.assertTrue(lft <= x and top <= y and right >= x + 132 and bottom >= y + 32, n)
      self.assertLess(bottom, y + 44)

  async def test_complete_tracking_workflow(self):
    _, report = await exercise(self.client)
    self.assertEqual(report["framesIndependentlyChecked"], 144)

  def test_pixel_check_rejects_the_original_even_if_a_receipt_claims_success(self):
    with self.assertRaisesRegex(ValueError, "Exposed PIN"):
      check_pixels(DEMO)

  async def test_nonzero_start_and_fractional_end(self):
    result = (await self.request(start=3, end=4.13, box=[984, 518, 132, 32])).json()
    self.assertEqual(result["samples"], 28)
    self.assertLess(result["points"][-1]["box"][1], 450)

  async def test_invalid_or_flat_selections_yield_no_partial_path(self):
    for change in [
      {"start": -1},
      {"end": 7},
      {"end": 13},
      {"limit": 1},
      {"box": [1270, 0, 40, 40]},
      {"box": [0, 0, 40, 40]},
      {"limit": 2},
    ]:
      with self.subTest(change=change):
        result = await self.request(**change)
        self.assertEqual(result.status_code, 422)
        self.assertEqual(list(result.json()), ["detail"])

  async def test_guide_two_corrections_without_returning_a_partial_path(self):
    clip = DEMO.with_name("flash-demo.mp4").read_bytes()
    original = [116, 415, 330, 64]
    changed = [116, 415, 430, 64]
    selection = {**SEED, "end": 3, "box": original, "corrections": []}
    for frame, box in [(36, changed), (37, original), (None, None)]:
      response = await self.client.post(
        "/api/track",
        files={"video": clip},
        headers={"X-Clausified": "studio"},
        data={"selection": json.dumps(selection)},
      )
      data = response.json()
      if frame:
        self.assertEqual(response.status_code, 422)
        self.assertNotIn("points", data)
        self.assertEqual(data["loss"]["frame"], frame)
        self.assertAlmostEqual(data["loss"]["time"], frame / 24)
        selection["corrections"].append({"frame": frame, "box": box})
    self.assertEqual(response.status_code, 200)
    self.assertEqual(data["samples"], 72)
    first, *rest = data["points"]
    path = Edit(start=0, end=3, box=first["box"], keyframes=rest)
    self.assertEqual(path.box_at(1.5)[2], 442)
    for i in [0, 35, 37, 71]:
      self.assertEqual(path.box_at(i / 24)[2], 342)

  async def test_reject_invalid_correction_sequences(self):
    for indices in [[0], [144], [1, 1], [15, 10], [2, 3, 4, 5, 6]]:
      response = await self.request(corrections=[{"frame": i, "box": SEED["box"]} for i in indices])
      self.assertEqual(response.status_code, 422)
      self.assertNotIn("loss", response.json())
    outside = await self.request(corrections=[{"frame": 10, "box": [1200, 2, 210, 32]}])
    self.assertEqual(outside.status_code, 422)

  def test_reject_loss_or_equally_plausible_targets(self):
    seed = np.random.default_rng(42).integers(0, 255, (16, 16), dtype=np.uint8)
    frame = np.zeros((64, 64), np.uint8)
    self.assertIsNone(locate(frame, seed, 0, 0))
    frame[:16, :16] = seed
    self.assertEqual(locate(frame, seed, 4, 2), (0, 0))
    frame[20:36, 20:36] = seed
    self.assertIsNone(locate(frame, seed, 4, 2))

  def test_path_budget(self):
    samples = [(0, 0, 0), (1, 10, 10), (2, 20, 20), (3, 10, 30)]
    self.assertEqual(simplify(samples, 3), [samples[0], samples[2], samples[3]])
    with self.assertRaises(TrackingError):
      simplify(samples, 2)
