"""Deploy a built studio only to the private your-organization CLAUSIFIED Sprite."""

import json
import secrets
import subprocess
import tarfile
import tempfile
from pathlib import Path

FLY = ".tools/flyctl" if Path(".tools/flyctl").is_file() else "flyctl"
TARGET = ["-o", "your-organization", "-s", "clausified"]


def fly(*args, capture=False):
  return subprocess.run(
    [FLY, "sprites", *args], check=True, stdout=subprocess.PIPE if capture else None, text=True
  ).stdout


def deploy():
  info = json.loads(fly("info", *TARGET, "--json", capture=True))
  settings = info["url_settings"]
  if (
    info["organization"] != "your-organization"
    or info["name"] != "clausified"
    or "app:clausified" not in info["labels"]
    or settings["auth"] != "sprite"
    or settings["private_access"] != "admins"
  ):
    raise SystemExit("Unexpected Sprite or URL access. Deployment stopped.")
  base = "/home/sprite/clausified"
  tag = secrets.token_hex(6)
  release = f"{base}/releases/{tag}"
  artifact = f"/tmp/clausified-{tag}.tar.gz"
  with tempfile.TemporaryDirectory() as tmp:
    archive = Path(tmp) / "release.tar.gz"
    files = [
      Path("requirements.lock"),
      Path("dist/index.html"),
      Path("dist/sample.mp4"),
      Path("dist/tracking-demo.mp4"),
      Path("dist/flash-demo.mp4"),
      Path("dist/sample.json"),
      Path("dist/santa.svg"),
      *Path("dist/assets").glob("*"),
      *Path("server").glob("*.py"),
    ]
    with tarfile.open(archive, "w:gz") as bundle:
      for file in files:
        if not file.is_file() or file.is_symlink():
          raise SystemExit("Missing or unexpected build artifact.")
        bundle.add(file, recursive=False)
    fly(
      "exec",
      *TARGET,
      "--no-stdin",
      "--no-port-forward",
      "--file",
      f"{archive}:{artifact}",
      "--",
      "bash",
      "-lc",
      f"""
      set -eu
      umask 077
      mkdir -p {release}
      cd {release}
      tar -xzf {artifact}
      command -v ffmpeg ffprobe tesseract sprite-env
      uv venv --python 3.12
      uv pip install --quiet -r requirements.lock
      .venv/bin/python -c 'from server.app import config; print(config())'
      """,
    )
  fly(
    "services",
    "register",
    *TARGET,
    "http",
    "--cwd",
    release,
    "--port",
    "8080",
    "--protocol",
    "http",
    "--env",
    "PATH=/.sprite/bin:/usr/local/bin:/usr/bin:/bin",
    "--env",
    "OMP_THREAD_LIMIT=2",
    "--env",
    f"CLAUSIFIED_DATA_DIR={base}/data",
    "--",
    f"{release}/.venv/bin/python",
    "-m",
    "uvicorn",
    "server.app:app",
    "--host",
    "0.0.0.0",
    "--port",
    "8080",
    "--no-access-log",
  )
  fly(
    "exec",
    *TARGET,
    "--no-stdin",
    "--no-port-forward",
    "--",
    "bash",
    "-lc",
    "curl --retry 5 --retry-connrefused -fsS http://127.0.0.1:8080/api/config && curl -fsS http://127.0.0.1:8080/ | grep '<title>'",
  )
  print("Private Sprite:", info["url"])


if __name__ == "__main__":
  deploy()
