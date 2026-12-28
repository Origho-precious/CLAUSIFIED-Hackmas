"""Explicitly saved privacy rules. No media or transcripts enter this database."""

import hashlib
import os
import re
import sqlite3
from contextlib import closing
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

router = APIRouter(prefix="/api/memory")
Phrase = Annotated[
  str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100, pattern=r"[^\W_]")
]
Audience = Literal["Client", "Internal"]


class Rule(BaseModel):
  model_config = ConfigDict(extra="forbid")
  phrase: Phrase
  aliases: list[Phrase] = Field(default_factory=list, max_length=8)
  # Public is implicit and cannot be turned off.
  audiences: list[Audience] = Field(max_length=2)


class Memory(BaseModel):
  revision: int = Field(default=0, ge=0, le=2**53)
  rules: list[Rule] = Field(default_factory=list, max_length=50)


def profile(request: Request):
  token = request.headers.get("X-Clausified-Profile", "")
  if not re.fullmatch(r"[a-f0-9]{64}", token):
    raise HTTPException(400, "Open privacy memory in this browser to access rules.")
  return hashlib.sha256(token.encode()).hexdigest()


def connect():
  directory = Path(os.getenv("CLAUSIFIED_DATA_DIR", ".data"))
  directory.mkdir(mode=0o700, parents=True, exist_ok=True)
  db = sqlite3.connect(directory / "privacy.sqlite3")
  db.execute("PRAGMA secure_delete = ON")
  db.execute("CREATE TABLE IF NOT EXISTS memory (owner TEXT PRIMARY KEY, settings TEXT NOT NULL)")
  return db


@router.get("")
def read_memory(request: Request) -> Memory:
  owner = profile(request)
  with closing(connect()) as db:
    row = db.execute("SELECT settings FROM memory WHERE owner = ?", (owner,)).fetchone()
  return Memory.model_validate_json(row[0]) if row else Memory()


@router.put("")
def save_memory(request: Request, memory: Memory) -> Memory:
  owner = profile(request)
  with closing(connect()) as db, db:
    db.execute("BEGIN IMMEDIATE")
    row = db.execute("SELECT settings FROM memory WHERE owner = ?", (owner,)).fetchone()
    current = Memory.model_validate_json(row[0]) if row else Memory()
    if memory.revision != current.revision:
      raise HTTPException(409, "Rules changed in another tab. Reopen memory to refresh.")
    memory.revision += 1
    db.execute("INSERT OR REPLACE INTO memory VALUES (?, ?)", (owner, memory.model_dump_json()))
  return memory
