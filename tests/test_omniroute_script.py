"""Tests du script qui démarre OmniRoute dans GitHub Actions (Docker simulé)."""

from __future__ import annotations

import os
import stat
import subprocess
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parent.parent / "scripts" / "omniroute.sh"

FAKE_DOCKER = """#!/bin/bash
echo "$*" >> "$FAKE_DOCKER_LOG"
if [ "$1" = "run" ]; then
  for arg in "$@"; do
    case "$prev" in --env-file) cp "$arg" "$FAKE_DOCKER_ENV_COPY" ;; esac
    prev="$arg"
  done
  echo "conteneur-123"
fi
if [ "$1" = "logs" ]; then echo "journal du conteneur"; fi
"""


class HealthHandler(BaseHTTPRequestHandler):
    healthy = True

    def do_GET(self) -> None:  # noqa: N802 (nom imposé par http.server)
        ok = self.path == "/api/monitoring/health" and self.healthy
        self.send_response(200 if ok else 503)
        self.end_headers()
        self.wfile.write(b'{"status":"healthy"}' if ok else b"{}")

    def log_message(self, *args) -> None:
        pass


@pytest.fixture
def health_server():
    server = HTTPServer(("127.0.0.1", 0), HealthHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    yield server
    server.shutdown()
    HealthHandler.healthy = True


@pytest.fixture
def fake_env(tmp_path: Path):
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    docker = bin_dir / "docker"
    docker.write_text(FAKE_DOCKER)
    docker.chmod(0o755)
    env = {
        "PATH": f"{bin_dir}:{os.environ['PATH']}",
        "RUNNER_TEMP": str(tmp_path),
        "FAKE_DOCKER_LOG": str(tmp_path / "docker.log"),
        "FAKE_DOCKER_ENV_COPY": str(tmp_path / "env-copy"),
        "OMNIROUTE_WAIT_SECONDS": "3",
    }
    return env, tmp_path


def run_script(env: dict[str, str], port: int, omniroute_env: str = "") -> subprocess.CompletedProcess:
    return subprocess.run(
        ["bash", str(SCRIPT)],
        env={**env, "OMNIROUTE_PORT": str(port), "OMNIROUTE_ENV": omniroute_env},
        capture_output=True,
        text=True,
        timeout=30,
    )


def test_starts_container_on_loopback_and_waits_for_health(fake_env, health_server):
    env, tmp = fake_env
    port = health_server.server_port

    result = run_script(env, port, "GROQ_API_KEY=gsk-secret\n# commentaire\n\nANTHROPIC_API_KEY=sk-ant-x\n")

    assert result.returncode == 0, result.stderr
    run_call = (tmp / "docker.log").read_text().splitlines()[0]
    assert run_call.startswith("run -d --name omniroute")
    assert f"-p 127.0.0.1:{port}:20128" in run_call
    assert "diegosouzapw/omniroute:" in run_call
    assert "OmniRoute prêt" in result.stdout


def test_env_file_holds_provider_keys_and_generated_secrets(fake_env, health_server):
    env, tmp = fake_env

    run_script(env, health_server.server_port, "GROQ_API_KEY=gsk-secret\n")

    copied = (tmp / "env-copy").read_text().splitlines()
    assert "GROQ_API_KEY=gsk-secret" in copied
    assert "OMNIROUTE_PROVIDER_ENV_KEYS=true" in copied
    assert "OMNIROUTE_HEADLESS=1" in copied
    secrets = {line.split("=", 1)[0]: line.split("=", 1)[1] for line in copied}
    for name in ("JWT_SECRET", "API_KEY_SECRET", "STORAGE_ENCRYPTION_KEY", "INITIAL_PASSWORD"):
        assert len(secrets[name]) >= 32


def test_env_file_is_private_and_removed_after_start(fake_env, health_server):
    env, tmp = fake_env

    result = run_script(env, health_server.server_port, "GROQ_API_KEY=gsk-secret\n")

    assert result.returncode == 0
    assert not (tmp / "omniroute.env").exists()
    assert stat.S_IMODE((tmp / "env-copy").stat().st_mode) & 0o077 == 0


def test_rejects_malformed_line_without_leaking_value(fake_env, health_server):
    env, tmp = fake_env

    result = run_script(env, health_server.server_port, "GROQ_API_KEY=ok\nmauvaise ligne gsk-fuite\n")

    assert result.returncode != 0
    assert "ligne 2" in result.stderr
    assert "gsk-fuite" not in result.stderr + result.stdout
    assert not (tmp / "docker.log").exists()


def test_rejects_overriding_reserved_settings(fake_env, health_server):
    env, _ = fake_env

    result = run_script(env, health_server.server_port, "REQUIRE_API_KEY=false\n")

    assert result.returncode != 0
    assert "REQUIRE_API_KEY" in result.stderr


def test_fails_with_container_logs_when_never_healthy(fake_env, health_server):
    env, tmp = fake_env
    HealthHandler.healthy = False

    result = run_script(env, health_server.server_port)

    assert result.returncode != 0
    assert "journal du conteneur" in result.stdout + result.stderr
    assert "logs" in (tmp / "docker.log").read_text()


def test_works_without_any_provider_key(fake_env, health_server):
    env, _ = fake_env

    result = run_script(env, health_server.server_port, "")

    assert result.returncode == 0, result.stderr
