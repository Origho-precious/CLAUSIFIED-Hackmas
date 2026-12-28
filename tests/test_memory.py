import os
import tempfile
import unittest
from unittest.mock import patch

import httpx

from server.app import app

RULE = {"phrase": "Aurora", "aliases": ["Preview environment"], "audiences": ["Client"]}


class MemoryTest(unittest.IsolatedAsyncioTestCase):
  async def asyncSetUp(self):
    folder = self.enterContext(tempfile.TemporaryDirectory())
    self.enterContext(patch.dict(os.environ, CLAUSIFIED_DATA_DIR=folder))
    self.client = httpx.AsyncClient(
      transport=httpx.ASGITransport(app=app),
      base_url="http://test",
      headers={"X-Clausified": "studio", "X-Clausified-Profile": "a" * 64},
    )
    self.addAsyncCleanup(self.client.aclose)

  async def test_isolation_revision_and_forget(self):
    first = {"revision": 0, "rules": [RULE]}
    created = await self.client.put("/api/memory", json=first)
    self.assertEqual(created.status_code, 200)
    self.assertEqual(created.headers["cache-control"], "no-store")
    loaded = await self.client.get("/api/memory")
    self.assertEqual(loaded.json(), {"revision": 1, "rules": [RULE]})
    other = await self.client.get("/api/memory", headers={"X-Clausified-Profile": "b" * 64})
    self.assertEqual(other.json()["rules"], [])
    stale = await self.client.put("/api/memory", json=first)
    self.assertEqual(stale.status_code, 409)
    removed = await self.client.put("/api/memory", json={"revision": 1, "rules": []})
    self.assertEqual(removed.status_code, 200)
    self.assertEqual((await self.client.get("/api/memory")).json()["rules"], [])

  async def test_require_profile_and_bound_rules(self):
    invalid = await self.client.get("/api/memory", headers={"X-Clausified-Profile": "bad"})
    self.assertEqual(invalid.status_code, 400)
    for rule in [{"phrase": " "}, {"aliases": ["foo"] * 9}, {"audiences": ["Public"]}]:
      response = await self.client.put("/api/memory", json={"rules": [RULE | rule]})
      self.assertEqual(response.status_code, 422)
    blocked = await self.client.put("/api/memory", json={"rules": []}, headers={"X-Clausified": ""})
    self.assertEqual(blocked.status_code, 403)

  async def test_saved_alias_scanned_without_echoing_private_text(self):
    from pathlib import Path

    await self.client.put("/api/memory", json={"rules": [RULE]})
    response = await self.client.post(
      "/api/scan",
      files={"video": ("sample.mp4", Path("public/sample.mp4").read_bytes(), "video/mp4")},
    )
    self.assertEqual(response.status_code, 200, response.text)
    matches = [item for item in response.json()["findings"] if item["kind"] == "Saved phrase"]
    self.assertTrue(matches)
    self.assertEqual(matches[0]["protectFor"], ["Public", "Client"])
    self.assertIn("box", matches[0])
    self.assertNotIn("aurora", response.text.lower())
    self.assertNotIn("preview environment", response.text.lower())
