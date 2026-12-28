import json
import os
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import httpx

from server.app import app
from server.connectors import gateway

BOX = "http://sprite.internal/v1/gateway/box/conn_test"
SPEECH = "http://sprite.internal/v1/gateway/deepgram/conn_speech"
SAMPLE = Path("public/sample.mp4").read_bytes()


class ConnectorTests(unittest.IsolatedAsyncioTestCase):
  async def asyncSetUp(self):
    self.enterContext(
      patch.dict(os.environ, {"SPRITE_BOX_GATEWAY": BOX, "SPRITE_DEEPGRAM_GATEWAY": SPEECH})
    )
    self.client = httpx.AsyncClient(
      transport=httpx.ASGITransport(app=app),
      base_url="http://test",
      headers={"X-Clausified": "studio"},
    )
    self.addAsyncCleanup(self.client.aclose)

  def test_discovery_requires_project_grant(self):
    with patch.dict(os.environ, {}, clear=True), patch("server.connectors.subprocess.run") as find:
      for match, url, expected in [
        ("connected", BOX, BOX),
        ("restricted", BOX, None),
        ("available", BOX, None),
        ("connected", SPEECH, None),
        ("connected", "https://example.org", None),
      ]:
        find.return_value = SimpleNamespace(
          stdout=json.dumps({"match": match, "connector": {"gateway_base_url": url}})
        )
        self.assertEqual(gateway("box"), expected)

  async def test_config_does_not_reveal_gateway_details(self):
    config = await self.client.get("/api/config")
    self.assertEqual(config.json(), {"box": True, "speech": True})
    self.assertEqual(config.headers["cache-control"], "no-store")

  async def test_box_list_then_import(self):
    with patch("server.box.httpx.request") as send:
      send.return_value = httpx.Response(
        200,
        json={
          "entries": [
            {"name": "Clips", "type": "folder", "id": "21"},
            {"type": "file", "name": "readme.txt", "id": "22"},
            {"type": "file", "name": "Demo.MOV", "id": "23", "shared_link": "private"},
          ],
          "next_marker": "next",
        },
      )
      listing = await self.client.post("/api/box/list", data={"folder": "0", "cursor": "page"})
      self.assertEqual(
        listing.json(),
        {
          "items": [
            {"name": "Clips", "type": "folder", "id": "21"},
            {"type": "file", "name": "Demo.MOV", "id": "23"},
          ],
          "next": "next",
        },
      )
      self.assertEqual(send.call_args.args, ("GET", BOX + "/2.0/folders/0/items"))
      self.assertEqual(send.call_args.kwargs["params"]["marker"], "page")
      send.return_value = httpx.Response(200, content=SAMPLE)
      video = await self.client.post("/api/box/download", data={"file_id": "23"})
      self.assertEqual(video.content, SAMPLE)
      self.assertEqual(send.call_args.args, ("GET", BOX + "/2.0/files/23/content"))

  async def test_retry_a_transient_box_read_only_once(self):
    with patch("server.box.httpx.request") as send, patch("server.box.time.sleep") as wait:
      send.side_effect = [httpx.Response(500), httpx.Response(200, json={"entries": []})]
      result = await self.client.post("/api/box/list", data={"folder": "0"})
      self.assertEqual(result.status_code, 200)
      self.assertEqual(send.call_count, 2)
      wait.assert_called_once()
      send.reset_mock()
      send.side_effect = [httpx.Response(503), httpx.Response(503)]
      result = await self.client.post("/api/box/download", data={"file_id": "23"})
      self.assertEqual(result.status_code, 502)
      self.assertEqual(send.call_count, 2)

  async def test_do_not_retry_box_uploads_or_denied_access(self):
    with patch("server.box.httpx.request") as send:
      send.return_value = httpx.Response(403)
      result = await self.client.post("/api/box/list", data={"folder": "0"})
      self.assertEqual(result.status_code, 403)
      send.assert_called_once()
      send.reset_mock()
      send.return_value = httpx.Response(502)
      result = await self.client.post(
        "/api/box/upload",
        files={"video": ("example-protected.mp4", SAMPLE, "video/mp4")},
        data={"folder": "0"},
      )
      self.assertEqual(result.status_code, 502)
      send.assert_called_once()

  async def test_box_new_upload_and_conflict(self):
    name = "sample-protected.mp4"
    with patch("server.box.httpx.request") as send:
      send.side_effect = [
        httpx.Response(201, json={"entries": [{"name": name}]}),
        httpx.Response(409, text="provider detail"),
      ]
      for status in (200, 409):
        result = await self.client.post(
          "/api/box/upload",
          data={"folder": "24"},
          files={"video": (name, b"rendered", "video/mp4")},
        )
        self.assertEqual(result.status_code, status, result.text)
        self.assertNotIn("provider detail", result.text)
        self.assertEqual(send.call_args.args, ("POST", BOX + "/upload/files/content"))
        parts = send.call_args.kwargs["files"]
        self.assertEqual([k for k, _ in parts], ["attributes", "file"])
        self.assertEqual(json.loads(parts[0][1][1]), {"name": name, "parent": {"id": "24"}})

  async def test_reject_bad_paths_and_unrendered_file(self):
    with patch("server.box.httpx.request") as send:
      response = await self.client.post("/api/box/download", data={"file_id": "../folders/1"})
      self.assertEqual(response.status_code, 422)
      response = await self.client.post(
        "/api/box/upload",
        data={"folder": "0"},
        files={"video": ("source.mp4", SAMPLE, "video/mp4")},
      )
      self.assertEqual(response.status_code, 422)
      send.assert_not_called()

  async def test_audio_opt_in(self):
    with (
      patch("server.media.visual_findings", side_effect=lambda *_: []),
      patch("server.connectors.httpx.post") as post,
    ):

      async def scan(speech):
        return await self.client.post(
          "/api/scan",
          files={"video": ("sample.mp4", SAMPLE, "video/mp4")},
          data={"speech": speech, "phrases": "Snowfall"},
        )

      self.assertEqual((await scan(False)).json()["findings"][0]["kind"], "Unscanned audio")
      post.assert_not_called()
      words = [
        {"word": "hello", "start": 0, "end": 0.5},
        {"word": "snowfall", "start": 1.25, "end": 1.8},
      ]
      post.return_value = httpx.Response(
        200, json={"results": {"channels": [{"alternatives": [{"words": words}]}]}}
      )
      result = await scan(True)
      self.assertEqual(result.status_code, 200)
      self.assertEqual(result.json()["findings"][0]["start"], 0.95)
      self.assertNotIn("snowfall", result.text)
      self.assertEqual(post.call_args.args, (SPEECH + "/v1/listen",))
      self.assertEqual(post.call_args.kwargs["content"][:4], b"RIFF")
      self.assertNotIn("Authorization", post.call_args.kwargs["headers"])
      post.return_value = httpx.Response(
        200, json={"results": {"channels": [{"alternatives": [{"words": []}]}]}}
      )
      self.assertEqual((await scan(True)).json()["findings"][0]["kind"], "Unrecognized audio")
      post.return_value = httpx.Response(403, text="sensitive")
      denied = await scan(True)
      self.assertEqual(denied.status_code, 403)
      self.assertNotIn("sensitive", denied.text)
