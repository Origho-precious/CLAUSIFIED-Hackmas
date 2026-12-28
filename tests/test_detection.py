import unittest

from server.detection import ALL, Matcher, contexts
from server.media import speech_findings
from server.memory import Rule


def transcript(text):
  return [{"word": word, "start": i, "end": i + 0.5} for i, word in enumerate(text.split())]


class DetectionTest(unittest.TestCase):
  def setUp(self):
    self.matcher = Matcher(
      [
        Rule(phrase="Snowfall", aliases=["Snow Peak"], audiences=["Client"]),
        Rule(phrase="Lumen", audiences=["Internal"]),
      ],
      set(),
    )

  def test_normalized_alias_with_word_boundaries(self):
    for phrase in ("snow-PEAK", "Ｓｎｏｗ_peak", "SnowPeak", "Snow fall"):
      self.assertEqual(
        self.matcher.line(phrase, None),
        {"kind": "Saved phrase", "protectFor": ["Public", "Client"]},
      )
    self.assertIsNone(self.matcher.line("snowfalling", None))

  def test_overlapping_scopes_and_stronger_defaults(self):
    self.assertEqual(
      self.matcher.line("Lumen Snowfall", "API key"), {"kind": "API key", "protectFor": ALL}
    )
    results = speech_findings(transcript("Snow fall Lumen"), ["fall lumen"], 4, self.matcher)
    self.assertEqual(len(results), 1)
    self.assertEqual(results[0]["protectFor"], ALL)
    self.assertGreater(results[0]["end"], 2.5)

  def test_spoken_alias_preserves_adjacent_words(self):
    results = speech_findings(transcript("Welcome Snow Peak team"), [], 4, self.matcher)
    self.assertEqual(
      results,
      [
        {
          "kind": "Spoken saved phrase",
          "start": 0.7,
          "end": 2.85,
          "protectFor": ["Public", "Client"],
        }
      ],
    )

  def test_project_context_covers_earlier_mentions_and_visuals_in_this_clip_only(self):
    words = transcript("Aurora news. The project is called Aurora.")
    matcher = Matcher([], contexts(words))
    results = speech_findings(words, [], 7, matcher)
    self.assertEqual([r["kind"] for r in results], ["Spoken project name"] * 2)
    self.assertEqual(
      matcher.line("aurora-build", None), {"kind": "Project name", "protectFor": ALL}
    )
    self.assertIsNone(Matcher([], contexts(transcript("Aurora news"))).line("Aurora", None))
