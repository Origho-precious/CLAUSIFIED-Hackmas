"""Produce our own fictional screen recording on macOS. No account data."""

import itertools
import json
import math
import random
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw, ImageFilter, ImageFont

root = Path(__file__).resolve().parents[1] / "public"
random.seed(9)
w, h = 1440, 810
canvas = Image.new("RGB", (w, h))
d = ImageDraw.Draw(canvas)


def mix(a, b, t):
  return tuple(
    round(x * (1 - t) + y * t) for x, y in zip(ImageColor.getrgb(a), ImageColor.getrgb(b))
  )


stops = [
  (0, "#4842a4"),
  (135, "#a269ca"),
  (303, "#fa879a"),
  (451, "#ffc086"),
  (525, "#ffd79c"),
  (810, "#412458"),
]
for (y1, a), (y2, b) in itertools.pairwise(stops):
  for y in range(y1, y2):
    d.line((0, y, w, y), mix(a, b, (y - y1) / (y2 - y1)))
for i in range(160):
  x, y = random.randrange(w), random.randrange(210)
  d.ellipse((x, y, x + 1, y + 1), "#ffcfeb")
for i in range(40):
  x, y = random.randrange(w), random.randint(120, 385)
  r = random.randrange(20, 210)
  d.polygon(
    [(x - r, y), (x + r, y + 2), (x + r / 3, y - 6), (x, y - 4), (x - r / 5, y - 11)],
    mix("#ffa7ac", "#ffdb9d", y / 440),
  )
for r in range(180, 54, -1):
  c = mix("#ff9a96", "#ffebaf", ((181 - r) / 130) ** 2)
  d.ellipse((1220 - r, 380 - r, 1220 + r, 380 + r), c)
d.ellipse((1163, 323, 1277, 437), "#fffbd8")


def tree(x, y, size, color):
  d.line((x, y, x, y - size), color, max(1, int(size / 45)))
  for j in range(1, 14):
    yy = y - size * (1 - j / 16)
    width = size * j / 90
    for direction in [-1, 1]:
      d.polygon(
        [
          (x, yy - size * 0.12),
          (x + direction * width * random.uniform(0.65, 1.2), yy + size * 0.06),
          (x, yy),
        ],
        color,
      )


for idx, (level, col) in enumerate(
  [
    (415, "#de7388"),
    (452, "#ae507f"),
    (504, "#7e3672"),
    (558, "#4a2863"),
    (646, "#2b2050"),
    (759, "#151434"),
  ]
):
  points = []
  for x in range(w):
    y = (
      level
      + math.sin(x / 112 + idx) * 35
      + math.sin(x / 48 + idx * 3) * 15
      + math.sin(x / 19) * 4
      + random.random() * 4
    )
    y += (1 - abs(x - 710) / 720) * 90
    points.append((x, y))
  d.polygon(points + [(w, h), (0, h)], col)
  if idx >= 2:
    for x, y in points[::3]:
      tree(x, y + 4, random.uniform(0.23, 1) * (idx - 1) ** 2 * 5, col)
for x, size in [(30, 370), (93, 270), (170, 158), (1290, 210), (1360, 270), (1433, 410)]:
  tree(x, 825, size, "#10112b")


def font(n, bold=False):
  return ImageFont.truetype("/System/Library/Fonts/Menlo.ttc", n, index=int(bold))


def write(x, y, s, col="#f3f3ff", n=29, b=False):
  f = font(n, b)
  d.text((x, y), s, fill=col, font=f, anchor="lt")
  return x + round(f.getlength(s))


shadow = Image.new("RGBA", canvas.size)
ImageDraw.Draw(shadow).rounded_rectangle((220, 188, 1220, 686), 27, "#09031bcc")
canvas.paste(
  shadow.filter(ImageFilter.GaussianBlur(33)),
  mask=shadow.filter(ImageFilter.GaussianBlur(33)).getchannel(3),
)
d.rounded_rectangle((220, 164, 1220, 656), 23, "#161620", "#656078", 2)
d.rounded_rectangle((222, 166, 1218, 222), 22, "#2b2b37")
d.rectangle((222, 193, 1218, 226), "#2b2b37")
for i, c in enumerate(["#ff605b", "#ffbf45", "#28ca42"]):
  d.ellipse((250 + i * 33, 186, 270 + i * 33, 206), c)
write(610, 185, "orbit-app — zsh", "#c5c4d0", 23)
pages = [
  (
    "cat .env.local",
    "Local environment",
    "API_KEY",
    "sk_demo_not_a_real_key_0000",
    "REGION",
    "us-west",
  ),
  ("orbit whoami", "Account details", "EMAIL", "alex@orbit.example", "ROLE", "Developer"),
  ("orbit status", "Preview environment", "BUILD", "Ready", "DEPLOY", "Preview"),
  ("orbit billing", "Monthly summary", "REVENUE", "$42,850.00", "PLAN", "Team"),
  ("orbit support", "Support contacts", "PHONE", "+1 202 555 0172", "HOURS", "9am - 5pm"),
]
times = [0, 6.5, 9.5, 13.5, 16.3, 20]
findings = []
with tempfile.TemporaryDirectory() as temp:
  for i, (cmd, comment, key, value, field, val) in enumerate(pages):
    screen = canvas.copy()
    d = ImageDraw.Draw(screen)

    def prompt(y):
      x = write(268, y, "➜  ", "#74ebbf", 29, True)
      x = write(x, y, "orbit-app ", "#84d7ff", 29, True)
      x = write(x, y, "git:", "#a79bff")
      return write(x, y, "(main) ", "#ff8695")

    write(prompt(273), 273, cmd)
    write(268, 345, "# " + comment, "#a0a1b5")
    x = write(268, 401, key + "=", "#f6c586")
    x0 = x - 10
    end = write(x, 401, value, "#90e9be")
    write(write(268, 459, field + "=", "#f6c586"), 459, val, "#90e9be")
    x = prompt(557)
    d.rectangle((x, 553, x + 15, 584), "#d7d9e8")
    screen.save(f"{temp}/{i}.png")
    finding = {
      "kind": ["API key", "Email address", "Spoken project name", "Revenue figure", "Phone number"][
        i
      ],
      "start": times[i],
      "end": times[i + 1],
    }
    if i != 2:
      finding["box"] = [x0, 390, end - x0 + 12, 50]
    findings.append(finding)
  (root / "sample.json").write_text(
    json.dumps(
      {
        "name": "Product walkthrough.mp4",
        "duration": 20,
        "width": w,
        "height": h,
        "findings": findings,
        "audio": True,
      },
      indent=2,
    )
  )
  lines = [
    "Welcome to Orbit. Let me walk you through the developer settings. Here is how we create a new key.",
    "Next up is your email address.",
    "This part is confidential. The project is called Snowfall.",
    "Here are the billing details.",
    "And finally, the support phone number.",
  ]
  args = ["ffmpeg", "-y", "-loglevel", "error"]
  filters = []
  for i, line in enumerate(lines):
    audio = f"{temp}/{i}.aiff"
    subprocess.run(["say", "-v", "Samantha", "-r", "182", "-o", audio, line], check=True)
    args += ["-i", audio]
    filters.append(
      f"[{i}:a]atrim=end={times[i + 1] - times[i] - 0.06},adelay={int(times[i] * 1000)}:all=1[a{i}]"
    )
  filters.append(
    "".join(f"[a{i}]" for i in range(5)) + "amix=inputs=5:normalize=0,apad=whole_dur=20[a]"
  )
  subprocess.run(
    [*args, "-filter_complex", ";".join(filters), "-map", "[a]", temp + "/voice.wav"], check=True
  )
  p = subprocess.Popen(
    [
      "ffmpeg",
      "-loglevel",
      "error",
      "-y",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgb24",
      "-s",
      "1440x810",
      "-r",
      "10",
      "-i",
      "-",
      "-i",
      temp + "/voice.wav",
      "-c:a",
      "aac",
      "-c:v",
      "libx264",
      "-crf",
      "16",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      str(root / "sample.mp4"),
    ],
    stdin=subprocess.PIPE,
  )
  for frame in range(200):
    t = frame / 10
    i = max(index for index, start in enumerate(times) if t >= start)
    img = Image.open(f"{temp}/{i}.png")
    draw = ImageDraw.Draw(img)
    x, y = round(965 + 116 * math.cos(t * 1.4)), round(531 + 38 * math.sin(t * 2))
    draw.polygon(
      [
        (x, y),
        (x, y + 34),
        (x + 8, y + 26),
        (x + 15, y + 39),
        (x + 21, y + 36),
        (x + 14, y + 22),
        (x + 26, y + 22),
      ],
      "#171624",
      "white",
      2,
    )
    p.stdin.write(img.tobytes())
  p.stdin.close()
  assert p.wait() == 0
