import hashlib
import json
import tempfile
import unittest
from array import array
from pathlib import Path

import httpx

from server.app import app
from server.media import ffmpeg, identify, probe, speech_findings

SAMPLE = Path("public/sample.mp4").read_bytes()
FINDINGS = json.loads(Path("public/sample.json").read_text())["findings"]
UPLOAD = {"video": ("sample.mp4", SAMPLE, "video/mp4")}


class MediaTest(unittest.IsolatedAsyncioTestCase):
  async def asyncSetUp(self):
    self.client = httpx.AsyncClient(
      transport=httpx.ASGITransport(app=app),
      base_url="http://test",
      headers={"X-Clausified": "studio"},
    )
    self.addAsyncCleanup(self.client.aclose)

  async def test_private_names(self):
    self.assertEqual(identify("Orbit / Snowfall", ["snowfall"]), "Private phrase")
    self.assertIsNone(identify("All clear", ["snowfall"]))

  async def test_speech_windows(self):
    words = [
      {"word": "Project", "start": 1, "end": 1.2},
      {"word": "Snowfall", "start": 1.3, "end": 2.0},
    ]
    result = speech_findings(words, ["project snowfall"], 3)
    self.assertEqual(len(result), 1)
    self.assertLess(result[0]["start"], 1)
    self.assertGreater(result[0]["end"], 2)

  async def test_scan_from_video(self):
    response = await self.client.post("/api/scan", files=UPLOAD)
    self.assertEqual(response.status_code, 200, response.text)
    self.assertEqual(response.json()["frameTimes"], [i / 10 for i in range(200)])
    items = response.json()["findings"]
    self.assertEqual(
      {f["kind"] for f in items},
      {"API key", "Revenue figure", "Email address", "Phone number", "Unscanned audio"},
    )
    self.assertNotIn("alex@", response.text)

  async def test_reject_invalid_boxes(self):
    response = await self.client.post(
      "/api/export",
      files=UPLOAD,
      data={"edits": json.dumps([{"start": 0, "end": 1, "box": [-1, 1, 2, 2]}])},
    )
    self.assertEqual(response.status_code, 422)

  async def test_rendered_pixels_and_sound(self):
    response = await self.client.post(
      "/api/export", files=UPLOAD, data={"edits": json.dumps(FINDINGS)}
    )
    self.assertEqual(response.status_code, 200)
    self.assertEqual(
      json.loads(response.headers["X-Clausified-Checks"]),
      {
        "maskedFrames": 161,
        "masks": 4,
        "mutes": 1,
        "sha256": hashlib.sha256(response.content).hexdigest(),
      },
    )
    with tempfile.TemporaryDirectory() as folder:
      clip = Path(folder) / "result.mp4"
      clip.write_bytes(response.content)
      self.assertAlmostEqual(probe(clip)["duration"], 20, delta=0.1)
      for f in FINDINGS:
        if "box" not in f:
          continue
        x, y, w, h = f["box"]
        crop = f"crop={w - 14}:{h - 14}:{x + 7}:{y + 7}"
        pixels = ffmpeg(
          clip,
          "-ss",
          str(f["start"] + 0.6),
          "-frames:v",
          "1",
          "-vf",
          crop,
          "-pix_fmt",
          "gray",
          "-f",
          "rawvideo",
          "pipe:1",
        )
        self.assertTrue(pixels)
        self.assertLess(max(pixels), 20)
      samples = array("h", ffmpeg(clip, "-vn", "-ac", "1", "-ar", "8000", "-f", "s16le", "pipe:1"))
      self.assertGreater(max(samples[: 8 * 8000]), 500)
      self.assertLess(max(map(abs, samples[10 * 8000 : 13 * 8000])), 5)
      self.assertGreater(max(samples[14 * 8000 :]), 500)
