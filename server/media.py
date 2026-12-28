"""All analysis and rendering runs in a fresh temporary directory per request."""

import csv
import io
import json
import math
import re
import subprocess
from itertools import pairwise
from pathlib import Path

from PIL import Image

from .connectors import transcribe
from .detection import ALL, Matcher, contexts
from .motion import Edit, commands
from .sampling import Sample, plan, transitions

PATTERNS = {
  "API key": r"(?i)(api[ _-]?key|password|secret|access[ _-]?token)\s*[:=]|\bsk[-_][a-z0-9_-]{8,}",
  "Email address": r"[\w.+-]+\s*@\s*[\w.-]+\.\w+",
  "Revenue figure": r"[$€£]\s*\d[\d,.]*",
  "Phone number": r"(?<!\w)(?:\+?\d[ ().-]*){10,15}(?!\w)",
}


def run(*args, timeout=90):
  return subprocess.run(args, capture_output=True, check=True, timeout=timeout).stdout


def ffmpeg_command(path, *args):
  return (
    "ffmpeg",
    "-nostdin",
    "-v",
    "error",
    "-protocol_whitelist",
    "file,pipe",
    "-format_whitelist",
    "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm",
    "-i",
    str(path),
    *args,
  )


def ffmpeg(path, *args):
  return run(*ffmpeg_command(path, *args))


def probe(path):
  info = json.loads(
    run(
      "ffprobe",
      "-v",
      "error",
      "-protocol_whitelist",
      "file,pipe",
      "-format_whitelist",
      "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm",
      "-show_streams",
      "-show_format",
      "-of",
      "json",
      str(path),
    )
  )
  video = next((s for s in info["streams"] if s["codec_type"] == "video"), None)
  if not video:
    raise ValueError("Please choose a video file.")
  duration = float(info["format"].get("duration", 0))
  w, h = video["width"], video["height"]
  if any(s.get("rotation", 0) % 180 for s in video.get("side_data_list", [])):
    w, h = h, w
  if not 0 < duration <= 90 or w * h > 1920 * 1080 or max(w, h) > 2048:
    raise ValueError("Use a clip up to 90 seconds and 1080p.")
  if video.get("sample_aspect_ratio", "1:1") not in ("1:1", "N/A"):
    raise ValueError("Use a video with square pixels.")
  return {
    "width": w,
    "height": h,
    "duration": duration,
    "audio": any(s["codec_type"] == "audio" for s in info["streams"]),
  }


def frame_info(path: Path, *, source=False):
  # Read presentation times from the encoded output. Sampling a fixed-rate
  # conversion can compare the right box with a nearby but different frame.
  data = json.loads(
    run(
      "ffprobe",
      "-v",
      "error",
      "-protocol_whitelist",
      "file,pipe",
      "-format_whitelist",
      "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=width,height:format=start_time:frame=best_effort_timestamp_time",
      "-of",
      "json",
      str(path),
    )
  )
  try:
    stream = data["streams"][0]
    times = [float(f["best_effort_timestamp_time"]) for f in data["frames"]]
    if source:
      origin = float(data["format"].get("start_time", 0))
      times = [round(t - origin, 6) for t in times]
    if (
      not times
      or any(not math.isfinite(t) for t in times)
      or any(b <= a for a, b in pairwise(times))
    ):
      raise ValueError()
    return stream["width"], stream["height"], times
  except (KeyError, TypeError, ValueError, IndexError) as exc:
    raise ValueError("Missing or invalid video timestamps.") from exc


def source_frames(path, duration):
  # Frame stepping is optional. A missing timestamp should not prevent redaction.
  try:
    _, _, times = frame_info(path, source=True)
  except (ValueError, subprocess.SubprocessError):
    return []
  if len(times) > 12000 or times[0] < 0 or times[-1] >= duration:
    return []
  return times


def identify(line, terms):
  for kind, pattern in PATTERNS.items():
    if re.search(pattern, line):
      return kind
  if any(t in line.casefold() for t in terms):
    return "Private phrase"


def recognize(path, terms, matcher):
  # Mask entire lines so that a partial OCR match still covers adjoining text.
  raw = run("tesseract", str(path), "stdout", "--psm", "11", "tsv", timeout=12)
  lines = {}
  for word in csv.DictReader(io.StringIO(raw.decode()), delimiter="\t", quoting=csv.QUOTE_NONE):
    if word["level"] == "5" and word["text"]:
      key = tuple(word[k] for k in ("block_num", "par_num", "line_num"))
      lines.setdefault(key, []).append(word)
  for words in lines.values():
    text = " ".join(word["text"] for word in words)
    detection = matcher.line(text, identify(text, terms))
    if detection:
      coords = [tuple(int(word[k]) for k in ("left", "top", "width", "height")) for word in words]
      yield (
        detection,
        [
          min(c[0] for c in coords),
          min(c[1] for c in coords),
          max(x + w for x, y, w, h in coords),
          max(y + h for x, y, w, h in coords),
        ],
      )


def extract_samples(path, meta, times):
  duration = meta["duration"]
  changes = transitions(ffmpeg_command(path), len(times)) if times else None
  if changes is None:
    samples = [Sample(i, max(0, i - 1), min(duration, i + 1.1)) for i in range(math.ceil(duration))]
    select = "fps=1:start_time=0:round=up"
    meta["visualScan"] = {"mode": "regular", "extra": 0, "skipped": 0}
  else:
    samples, skipped = plan(times, duration, changes)
    select = "select='" + "+".join(f"eq(n,{sample.index})" for sample in samples) + "'"
    meta["visualScan"] = {
      "mode": "adaptive",
      "extra": sum(s.seen_at is not None for s in samples),
      "skipped": skipped,
    }
  ffmpeg(
    path,
    "-map",
    "0:v:0",
    "-an",
    "-vf",
    select + ",scale='min(1440,iw)':-2",
    "-fps_mode",
    "passthrough",
    "-frames:v",
    str(len(samples)),
    str(path.parent / "%03d.png"),
  )
  frames = sorted(path.parent.glob("*.png"))
  if not frames or (changes is not None and len(frames) != len(samples)):
    raise ValueError("Could not read the selected video frames. Try a shorter MP4.")
  return zip(samples, frames)


def visual_findings(path, meta, terms, matcher, times):
  w, h = meta["width"], meta["height"]
  previous, findings = {}, []
  for sample, frame in extract_samples(path, meta, times):
    with Image.open(frame) as im:
      sx, sy = w / im.width, h / im.height
      # Reuse detections for unchanged screen captures.
      pixels = im.resize((240, 135)).tobytes()
    if pixels != previous.get("pixels"):
      previous = {"pixels": pixels, "detections": list(recognize(frame, terms, matcher))}
    frame.unlink()
    for detection, (l, t, r, b) in previous["detections"]:
      x, y = max(0, int(l * sx) - 12), max(0, int(t * sy) - 10)
      right, bottom = min(w, int(r * sx) + 13), min(h, int(b * sy) + 11)
      for prev in reversed(findings):
        a, c, bw, bh = prev["box"]
        if (
          prev["kind"] == detection["kind"]
          and prev.get("protectFor") == detection.get("protectFor")
          and prev["end"] >= sample.start
          and abs(a - x) < 20
          and abs(c - y) < 16
        ):
          prev["end"] = max(prev["end"], sample.end)
          prev["start"] = min(prev["start"], sample.start)
          if sample.seen_at is None:
            prev.pop("seenAt", None)
          left, top = min(x, a), min(y, c)
          prev["box"] = [left, top, max(a + bw, right) - left, max(c + bh, bottom) - top]
          break
      else:
        findings.append(
          {
            **detection,
            "start": sample.start,
            "end": sample.end,
            **({"seenAt": sample.seen_at} if sample.seen_at is not None else {}),
            "box": [x, y, right - x, bottom - y],
          }
        )
    if len(findings) > 150:
      raise ValueError("Too many matches. Please use a shorter clip.")
  return findings


def speech_findings(words, terms, duration, matcher=None):
  spans = list(matcher.matches([w["word"] for w in words])) if matcher else []
  for i, word in enumerate(words):
    for j in range(i, min(len(words), i + 12)):
      phrase = " ".join(w["word"] for w in words[i : j + 1])
      kind = identify(phrase, terms)
      if kind:
        # Only mute the shortest matching phrase, preserving preceding speech.
        if j > i and identify(" ".join(w["word"] for w in words[i + 1 : j + 1]), terms):
          break
        spans.append((i, j, {"kind": kind}))
        break
  results = []
  for i, j, info in sorted(spans, key=lambda span: (span[0], span[1])):
    start = max(0, words[i]["start"] - 0.3)
    end = min(duration, words[j]["end"] + 0.35)
    if start >= end:
      continue
    if results and results[-1]["end"] >= start:
      previous = results[-1]
      previous["end"] = max(previous["end"], end)
      # An overlapping built-in or one-time phrase always wins over a narrower rule.
      if "protectFor" in previous:
        previous["protectFor"] = [
          a for a in ALL if a in previous["protectFor"] or a in info.get("protectFor", ALL)
        ]
        if info["kind"] != "Saved phrase":
          previous["kind"] = "Spoken " + info["kind"].lower()
    else:
      results.append({**info, "kind": "Spoken " + info["kind"].lower(), "start": start, "end": end})
  return results


def analyze(path, phrases, speech, rules=()):
  meta = probe(path)
  terms = [s.strip().casefold() for s in phrases.splitlines() if s.strip()]
  words = []
  if meta["audio"] and speech:
    wav = ffmpeg(path, "-vn", "-ac", "1", "-ar", "16000", "-f", "wav", "pipe:1")
    words = transcribe(wav)
  matcher = Matcher(rules, contexts(words))
  times = source_frames(path, meta["duration"])
  findings = visual_findings(path, meta, terms, matcher, times)
  if meta["audio"]:
    if words:
      findings.extend(speech_findings(words, terms, meta["duration"], matcher))
    else:
      kind = "Unrecognized audio" if speech else "Unscanned audio"
      findings.append({"kind": kind, "start": 0, "end": meta["duration"]})
  if len(findings) > 300:
    raise ValueError("Too many matches. Please use a shorter clip.")
  return {
    **meta,
    "findings": sorted(findings, key=lambda f: f["start"]),
    "frameTimes": times,
  }


def render(path: Path, edits: list[Edit]):
  meta = probe(path)
  video, audio, motion = [], [], []
  if sum(len(edit.keyframes) for edit in edits) > 300:
    raise ValueError("Too many motion keyframes.")
  for index, edit in enumerate(edits):
    if edit.end > meta["duration"] + 0.1:
      raise ValueError("Edit exceeds clip length.")
    # FFmpeg can evaluate t for the 10.1s frame as 10.100000000000001.
    # Compare whole microseconds, matching ffprobe and sendcmd precision.
    start = round(round(edit.start, 6) * 1_000_000)
    end = round(round(edit.end, 6) * 1_000_000)
    interval = f"between(round(t*1000000),{start},{end})"
    if edit.box is not None:
      for _, (x, y, w, h) in edit.points():
        if min(x, y) < 0 or min(w, h) < 1 or x + w > meta["width"] or y + h > meta["height"]:
          raise ValueError("Edit exceeds video bounds.")
      target = "drawbox"
      if edit.keyframes:
        target = f"drawbox@mask{index:03d}"
        motion.extend(commands(edit, target))
        interval = f"gte(round(t*1000000),{start})*lt(round(t*1000000),{end})"
      x, y, w, h = edit.box
      video.append(f"{target}=x={x}:y={y}:w={w}:h={h}:color=black:t=fill:enable='{interval}'")
    else:
      # Audio frames can straddle boundaries. Pad each cut conservatively.
      audio.append(f"volume=0:enable='between(t,{edit.start - 0.1:.6f},{edit.end + 0.1:.6f})'")
  if motion:
    script = path.parent / "motion.cmd"
    script.write_text("\n".join(motion))
    video.insert(0, f"sendcmd=f='{script}'")
  video.append("pad=ceil(iw/2)*2:ceil(ih/2)*2")
  args = [
    "-map",
    "0:v:0",
    "-map",
    "0:a:0?",
    "-map_metadata",
    "-1",
    "-map_chapters",
    "-1",
    "-vf",
    ",".join(video),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-pix_fmt",
    "yuv420p",
  ]
  if meta["audio"] and audio:
    args += ["-af", "asetnsamples=n=256," + ",".join(audio)]
  output = path.parent / "protected.mp4"
  ffmpeg(path, *args, "-c:a", "aac", "-movflags", "+faststart", str(output))
  return output
