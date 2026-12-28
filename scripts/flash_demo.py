"""Build the fictional one-frame exposure fixture on macOS."""

import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


def generate():
  out = Path(__file__).resolve().parents[1] / "public/flash-demo.mp4"
  base = Image.new("RGB", (1280, 720), "#101117")
  d = ImageDraw.Draw(base)

  def label(x, y, text, size, fill="#efeff4", bold=False):
    font = ImageFont.truetype(
      "/System/Library/Fonts/Supplemental/Arial" + (" Bold" if bold else "") + ".ttf", size
    )
    d.text((x, y), text, font=font, fill=fill)

  label(75, 64, "CLAUSIFIED", 24, "#ff887f", True)
  label(945, 68, "FICTIONAL   /   24 FPS", 19, "#a3a6b5", True)
  label(75, 143, "Blink and you’ll miss it.", 54, bold=True)
  label(75, 231, "An email address appears for a single frame.", 26, "#c6c8d8")
  d.rounded_rectangle((76, 318, 1204, 545), radius=22, fill="#22252f", outline="#3b3e47", width=2)
  label(120, 361, "SIGNED IN AS", 18, "#79dfc4", True)
  label(75, 607, "00:00", 18, "#adb2c4")
  label(1150, 607, "00:03", 18, "#adb2c4")
  with subprocess.Popen(
    [
      "ffmpeg",
      "-y",
      "-v",
      "error",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgb24",
      "-s",
      "1280x720",
      "-r",
      "24",
      "-i",
      "pipe:0",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      str(out),
    ],
    stdin=subprocess.PIPE,
  ) as encoder:
    for i in range(72):
      frame = base.copy()
      d = ImageDraw.Draw(frame)
      label(118, 416, "alex@example.com" if i == 36 else "Demo account", 45, bold=True)
      d.rounded_rectangle((158, 614, 1120, 620), 3, fill="#353846")
      d.rounded_rectangle((158, 614, 164 + 956 * i // 71, 620), 3, fill="#ff887f")
      encoder.stdin.write(frame.tobytes())
  if encoder.returncode:
    raise RuntimeError("Video generation failed.")


if __name__ == "__main__":
  generate()
