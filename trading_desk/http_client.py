"""Petit client HTTP JSON (stdlib) injectable, pour tester sans réseau."""

from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Protocol

TIMEOUT_SECONDS = 20


class HttpError(RuntimeError):
    def __init__(self, status: int, message: str, body: Any = None):
        super().__init__(f"HTTP {status} : {message}")
        self.status = status
        self.body = body


class HttpClient(Protocol):
    def request(
        self,
        method: str,
        url: str,
        headers: dict[str, str] | None = None,
        params: dict[str, Any] | None = None,
        json_body: Any = None,
    ) -> tuple[int, Any]: ...


class UrllibClient:  # pragma: no cover - réseau réel
    def request(self, method, url, headers=None, params=None, json_body=None):
        if params:
            url = f"{url}?{urllib.parse.urlencode(params)}"
        data = json.dumps(json_body).encode() if json_body is not None else None
        req = urllib.request.Request(url, data=data, method=method, headers={
            "Accept": "application/json",
            **({"Content-Type": "application/json"} if data else {}),
            **(headers or {}),
        })
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT_SECONDS) as resp:
                return resp.status, _decode(resp.read())
        except urllib.error.HTTPError as exc:
            return exc.code, _decode(exc.read())
        except (urllib.error.URLError, TimeoutError) as exc:
            raise HttpError(0, f"connexion impossible à {urllib.parse.urlsplit(url).netloc}") from exc


def _decode(raw: bytes) -> Any:  # pragma: no cover - réseau réel
    if not raw:
        return None
    try:
        return json.loads(raw)
    except ValueError:
        return {"raw": raw[:500].decode(errors="replace")}
