"""Box reads and explicit saves through the Sprite's connector."""

import json
import re
import time
from pathlib import Path

import httpx
from fastapi import APIRouter, Form, UploadFile
from fastapi.responses import Response

from .connectors import ConnectorError, ensure_success, required

router = APIRouter(prefix="/api/box")
MAX_DOWNLOAD = 64 * 1024 * 1024
MAX_UPLOAD = 50 * 1024 * 1024 - 4096
ID_PATTERN = r"^[0-9]{1,30}$"
MEDIA_TYPES = {".mov": "video/quicktime", ".mp4": "video/mp4", ".webm": "video/webm"}


def box_request(method, path, **kwargs):
  try:
    url = required("box") + path
    response = httpx.request(method, url, timeout=90, trust_env=False, **kwargs)
    # A gateway can briefly fail while refreshing the connected account.
    # Retrying a save could create duplicates. Only retry idempotent reads once.
    if method == "GET" and response.status_code in (500, 502, 503, 504):
      time.sleep(0.6)
      response = httpx.request(method, url, timeout=90, trust_env=False, **kwargs)
    ensure_success(response, "Box")
    return response
  except httpx.HTTPError:
    raise ConnectorError("Could not reach Box. Check your connector and retry.") from None


@router.post("/list")
def list_items(
  folder: str = Form(..., pattern=ID_PATTERN), cursor: str = Form("", max_length=2048)
):
  params = {"fields": "id,type,name,size", "limit": 100, "usemarker": "true"}
  if cursor:
    params["marker"] = cursor
  response = box_request("GET", f"/2.0/folders/{folder}/items", params=params)
  try:
    data = response.json()
    items = []
    for entry in data["entries"]:
      kind = entry["type"]
      if kind == "folder" or (kind == "file" and Path(entry["name"]).suffix.lower() in MEDIA_TYPES):
        items.append({"type": kind, "id": entry["id"], "name": entry["name"]})
    return {"items": items, "next": data.get("next_marker")}
  except (KeyError, TypeError, ValueError):
    raise ConnectorError("Box returned an unreadable folder listing.") from None


@router.post("/download")
def download(file_id: str = Form(..., pattern=ID_PATTERN)):
  response = box_request("GET", f"/2.0/files/{file_id}/content")
  if response.status_code != 200:
    raise ConnectorError("Box has not finished preparing the recording. Retry shortly.")
  if len(response.content) > MAX_DOWNLOAD:
    raise ConnectorError("Choose a Box video up to 64 MiB.", 413)
  return Response(
    response.content,
    media_type="application/octet-stream",
    headers={"X-Content-Type-Options": "nosniff"},
  )


@router.post("/upload")
def upload(video: UploadFile, folder: str = Form(..., pattern=ID_PATTERN)):
  name = video.filename or ""
  if (
    not re.fullmatch(r"[^/\\\x00-\x1f]{1,110}-protected\.mp4", name)
    or video.content_type != "video/mp4"
  ):
    raise ConnectorError("Choose a rendered MP4 from the export panel.", 422)
  if video.size is None or video.size > MAX_UPLOAD:
    raise ConnectorError(
      "This render is too large for Box. Download locally or shorten the recording.", 413
    )
  attributes = json.dumps({"name": name, "parent": {"id": folder}})
  response = box_request(
    "POST",
    "/upload/files/content",
    files=[
      ("attributes", (None, attributes, "application/json")),
      ("file", (name, video.file, "video/mp4")),
    ],
  )
  try:
    return {"name": response.json()["entries"][0]["name"]}
  except (KeyError, TypeError, IndexError, ValueError):
    raise ConnectorError(
      "Box did not confirm the save. Check the folder before retrying."
    ) from None
