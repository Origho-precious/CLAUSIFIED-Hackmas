import json
import subprocess
import tempfile
from pathlib import Path

from fastapi import FastAPI, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import TypeAdapter
from starlette.background import BackgroundTask

from .box import router as box_router
from .connectors import ConnectorError, gateway
from .media import Edit, analyze, render
from .memory import read_memory
from .memory import router as memory_router
from .tracking import Selection, SubjectLost, TrackingError, track
from .verification import VerificationError, verify_export

app = FastAPI(docs_url=None, redoc_url=None)
app.include_router(box_router)
app.include_router(memory_router)
MAX_SIZE = 64 * 1024 * 1024


@app.exception_handler(ConnectorError)
async def connector_error(request: Request, exc: ConnectorError):
  return JSONResponse({"detail": exc.detail}, status_code=exc.status)


@app.middleware("http")
async def private_requests(request: Request, call_next):
  if request.method in {"POST", "PUT"} and request.headers.get("X-Clausified") != "studio":
    return JSONResponse({"detail": "Open the studio to process videos."}, 403)
  response = await call_next(request)
  if request.url.path.startswith("/api/"):
    response.headers["Cache-Control"] = "no-store"
  return response


@app.get("/api/config")
def config():
  return {"speech": bool(gateway("deepgram")), "box": bool(gateway("box"))}


def save(video, directory):
  path = Path(directory) / "clip"
  with path.open("wb") as dest:
    while chunk := video.file.read(1024 * 1024):
      if dest.tell() + len(chunk) > MAX_SIZE:
        raise HTTPException(413, "Choose a clip under 64 MiB.")
      dest.write(chunk)
  return path


@app.post("/api/scan")
def scan(
  request: Request,
  video: UploadFile,
  phrases: str = Form("", max_length=1500),
  speech: bool = Form(False),
):
  with tempfile.TemporaryDirectory() as directory:
    try:
      rules = read_memory(request).rules if "X-Clausified-Profile" in request.headers else []
      return analyze(save(video, directory), phrases, speech, rules)
    except ValueError as exc:
      raise HTTPException(422, str(exc))
    except subprocess.SubprocessError:
      raise HTTPException(422, "Could not scan this file. Try a shorter MP4 recording.")


@app.post("/api/track")
def track_subject(video: UploadFile, selection: str = Form(..., max_length=1024)):
  with tempfile.TemporaryDirectory() as directory:
    try:
      request = Selection.model_validate_json(selection)
      return track(save(video, directory), request)
    except SubjectLost as exc:
      return JSONResponse({"detail": str(exc), "loss": exc.loss}, status_code=422)
    except TrackingError as exc:
      raise HTTPException(422, str(exc)) from exc
    except (ValueError, subprocess.SubprocessError):
      raise HTTPException(422, "Check the video and starting selection.")


@app.post("/api/export")
def export(video: UploadFile, edits: str = Form(..., max_length=60000)):
  directory = tempfile.TemporaryDirectory()
  try:
    cuts = TypeAdapter(list[Edit]).validate_json(edits)
    if len(cuts) > 300:
      raise ValueError()
    output = render(save(video, directory.name), cuts)
    report = verify_export(output, cuts)
    return FileResponse(
      output,
      headers={"X-Clausified-Checks": json.dumps(report)},
      media_type="video/mp4",
      filename="protected.mp4",
      background=BackgroundTask(directory.cleanup),
    )
  except VerificationError as exc:
    directory.cleanup()
    raise HTTPException(422, str(exc)) from exc
  except (ValueError, subprocess.SubprocessError):
    directory.cleanup()
    raise HTTPException(422, "Unable to render these edits. Check clip format and time ranges.")
  except Exception:
    directory.cleanup()
    raise


app.mount("/", StaticFiles(directory="dist", html=True, check_dir=False), name="studio")
