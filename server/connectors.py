"""Resolve connectors inside Sprites. Provider credentials never enter the app."""

import json
import os
import re
import subprocess
from typing import Literal

import httpx

Provider = Literal["box", "deepgram"]
GATEWAYS = ("http://sprite.internal/v1/gateway/", "https://api.sprites.dev/v1/gateway/")


class ConnectorError(Exception):
  def __init__(self, detail: str, status: int = 502):
    self.detail = detail
    self.status = status
    super().__init__(detail)


def gateway(provider: Provider) -> str | None:
  base = os.environ.get(f"SPRITE_{provider.upper()}_GATEWAY", "")
  if not base and provider == "deepgram":
    base = os.environ.get("SPRITE_DEEPGRAM_LISTEN_URL", "").removesuffix("/v1/listen")
  if not base:
    try:
      result = subprocess.run(
        ["sprite-env", "connectors", "find", provider], capture_output=True, check=True, timeout=5
      )
      data = json.loads(result.stdout)
      if data.get("match") != "connected":
        return None
      base = data["connector"]["gateway_base_url"]
    except (OSError, subprocess.SubprocessError, ValueError, KeyError, TypeError, AttributeError):
      return None
  if not isinstance(base, str):
    return None
  base = base.rstrip("/")
  for prefix in GATEWAYS:
    if base.startswith(prefix + provider + "/") and re.fullmatch(
      "[A-Za-z0-9_-]+", base.removeprefix(prefix + provider + "/")
    ):
      return base
  return None


def required(provider: Provider) -> str:
  url = gateway(provider)
  if not url:
    raise ConnectorError(f"Grant this Sprite access to the {provider} connector and reload.", 503)
  return url


def ensure_success(response: httpx.Response, name: str):
  if response.is_success:
    return
  messages = {
    401: "Reconnect the account in Fly and try again.",
    403: "Check the Sprite access policy and provider permissions.",
    404: "The item or gateway route is unavailable.",
    409: "A file with this name already exists. Choose another folder.",
    413: "This file exceeds the connector upload limit.",
    429: "The service is rate limited. Try again later.",
  }
  raise ConnectorError(
    f"{name} request failed. " + messages.get(response.status_code, "Please try again."),
    response.status_code if 400 <= response.status_code < 500 else 502,
  )


def transcribe(wav: bytes) -> list[dict]:
  try:
    response = httpx.post(
      required("deepgram") + "/v1/listen",
      params={"model": "nova-3", "smart_format": "true", "punctuate": "true"},
      headers={"Content-Type": "audio/wav"},
      content=wav,
      timeout=120,
      trust_env=False,
    )
    ensure_success(response, "Deepgram")
    words = response.json()["results"]["channels"][0]["alternatives"][0]["words"]
    if not isinstance(words, list):
      raise TypeError()
    for word in words:
      if not isinstance(word["word"], str) or not 0 <= word["start"] < word["end"] <= 91:
        raise ValueError()
    return words
  except (ValueError, KeyError, IndexError, TypeError, httpx.HTTPError):
    raise ConnectorError(
      "Deepgram did not return a usable transcript. Check the connection or scan without speech."
    ) from None
