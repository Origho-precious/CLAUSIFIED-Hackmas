"""Rehearse the synthetic tracking workflow with a local studio or a Sprite tunnel."""

import argparse
import asyncio
import hashlib
import json
import tempfile
from pathlib import Path

import cv2
import httpx

DEMO = Path(__file__).resolve().parents[1] / "public/tracking-demo.mp4"
SEED = {"start": 0, "end": 6, "box": [730, 322, 132, 32], "limit": 12}
FRAME_COUNT = 144


def require(condition, message):
  if not condition:
    raise ValueError(message)


def check_pixels(path: Path):
  # The expected PIN coordinates come from the fixture, independently of the
  # tracker, its interpolation, and the receipt returned by the export service.
  turns = [(730, 322), (984, 518), (1006, 296)]
  video = cv2.VideoCapture(str(path))
  try:
    for n in range(FRAME_COUNT):
      ok, frame = video.read()
      require(ok and frame.shape[:2] == (720, 1280), f"Missing or malformed frame {n + 1}")
      i, t = divmod(n, 72)
      x, y = [round(a + (b - a) * t / 72) for a, b in zip(turns[i], turns[i + 1])]
      gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
      pin = gray[y + 6 : y + 26, x + 6 : x + 126]
      reference = gray[y + 6 : y + 26, x - 600 : x - 480]
      require(pin.max() < 25, f"Exposed PIN on frame {n + 1}")
      require(
        reference.max() > 155 and reference.min() < 110, f"Hidden comparison on frame {n + 1}"
      )
      require(gray[y + 44, x + 10] > 150, f"Mask reaches neighboring content on frame {n + 1}")
    require(not video.read()[0], "Unexpected extra frames")
  finally:
    video.release()


async def exercise(client: httpx.AsyncClient):
  source = DEMO.read_bytes()

  async def post(route, **fields):
    response = await client.post(
      "/api/" + route,
      headers={"X-Clausified": "studio"},
      files={"video": ("demo.mp4", source, "video/mp4")},
      data=fields,
    )
    response.raise_for_status()
    return response

  scan = (await post("scan")).json()
  times = scan["frameTimes"]
  require(
    len(times) == FRAME_COUNT and all(abs(t - i / 24) < 1e-6 for i, t in enumerate(times)),
    "Unexpected source timeline",
  )
  result = (await post("track", selection=json.dumps(SEED))).json()
  first, *rest = result["points"]
  require(
    result["samples"] == FRAME_COUNT and first["offset"] == 0 and 1 <= len(rest) <= 11,
    "Incomplete tracking result",
  )
  edit = {"start": 0, "end": 6, "box": first["box"], "keyframes": rest}
  response = await post("export", edits=json.dumps([edit]))
  receipt = json.loads(response.headers["X-Clausified-Checks"])
  require(
    receipt["maskedFrames"] == receipt["motionSamples"] == FRAME_COUNT
    and receipt["movingMasks"] == receipt["masks"] == 1
    and receipt["mutes"] == 0,
    "Unexpected mask coverage",
  )
  require(
    hashlib.sha256(response.content).hexdigest() == receipt["sha256"], "Export digest mismatch"
  )
  with tempfile.TemporaryDirectory() as directory:
    path = Path(directory) / "protected.mp4"
    path.write_bytes(response.content)
    check_pixels(path)
  return response.content, {
    "fixture": "Fictional moving PIN, right-hand card",
    "positions": len(rest) + 1,
    "framesIndependentlyChecked": FRAME_COUNT,
    "checks": ["PIN covered", "Comparison PIN visible", "Clearance below mask", "SHA-256 matches"],
    "receipt": receipt,
  }


async def main():
  parser = argparse.ArgumentParser(description=__doc__)
  parser.add_argument("--port", type=int, default=8137, help="Loopback studio or tunnel port")
  parser.add_argument("--output", type=Path, help="New directory for the checked MP4 and JSON")
  args = parser.parse_args()
  async with httpx.AsyncClient(
    base_url=f"http://127.0.0.1:{args.port}", timeout=120, trust_env=False
  ) as client:
    mp4, report = await exercise(client)
  details = json.dumps(report, indent=2) + "\n"
  if args.output:
    args.output.mkdir(parents=True, exist_ok=False)
    (args.output / "CLAUSIFIED.mp4").write_bytes(mp4)
    (args.output / "checks.json").write_text(details)
  print(details)


if __name__ == "__main__":
  asyncio.run(main())
