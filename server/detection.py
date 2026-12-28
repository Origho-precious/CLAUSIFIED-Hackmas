"""Resolve saved aliases and temporary project names without returning source text."""

import re
import unicodedata

from .memory import Rule

# Only the first name after an explicit naming cue. Never persist inferred terms.
CUE = re.compile(r"\b(?:project is (?:called|named)|code ?name is|code named) ([^ ]{3,})\b")
ALL = ["Public", "Client", "Internal"]


def tokens(text):
  return re.findall(r"[^\W_]+", unicodedata.normalize("NFKC", text).casefold())


def contexts(words):
  text = " ".join(tokens(" ".join(w["word"] for w in words)))
  return {
    name
    for name in CUE.findall(text)
    if name not in {"the", "this", "that", "our", "your", "for", "and"}
  }


class Matcher:
  def __init__(self, rules: list[Rule], names: set[str]):
    self.index = {}
    self.longest = 0
    for rule in rules:
      for phrase in [rule.phrase, *rule.aliases]:
        self.add(phrase, "Saved phrase", ["Public", *rule.audiences])
    for name in names:
      self.add(name, "Project name", ALL)

  def add(self, phrase, kind, audiences):
    key = "".join(tokens(phrase))
    if not key:
      return
    self.longest = max(self.longest, len(key))
    previous = self.index.get(key, {})
    self.index[key] = {
      "kind": kind,
      "protectFor": [a for a in ALL if a in audiences or a in previous.get("protectFor", [])],
    }

  def matches(self, parts):
    # Match whole tokens, allowing separators to differ between OCR and transcription.
    pieces = [(i, token) for i, part in enumerate(parts) for token in tokens(part)]
    for pos, (first, _) in enumerate(pieces):
      key = ""
      for j in range(pos, len(pieces)):
        last, token = pieces[j]
        key += token
        if len(key) > self.longest:
          break
        if key in self.index:
          yield first, last, self.index[key]

  def line(self, text, kind):
    matches = [info for _, _, info in self.matches([text])]
    if not matches:
      return {"kind": kind} if kind else None
    if not kind:
      kind = "Project name" if any(m["kind"] == "Project name" for m in matches) else "Saved phrase"
    return {
      "kind": kind,
      "protectFor": [a for a in ALL if any(a in m["protectFor"] for m in matches)],
    }
