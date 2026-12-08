"""Remember which listings were already sent, so each alert goes out once."""

from __future__ import annotations

import json
import time
from pathlib import Path

RETENTION_SECONDS = 14 * 24 * 3600


class SeenStore:
    def __init__(self, path: Path, now: float | None = None):
        self._path = path
        self._now = now if now is not None else time.time()
        self._seen = self._load()

    def _load(self) -> dict[str, float]:
        if not self._path.exists():
            return {}
        try:
            data = json.loads(self._path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return {}
        if not isinstance(data, dict):
            return {}
        cutoff = self._now - RETENTION_SECONDS
        return {k: float(v) for k, v in data.items() if isinstance(v, (int, float)) and v >= cutoff}

    @property
    def is_empty(self) -> bool:
        return not self._seen

    def __contains__(self, key: str) -> bool:
        return key in self._seen

    def add(self, key: str) -> None:
        self._seen = {**self._seen, key: self._now}

    def save(self) -> None:
        self._path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self._path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self._seen, sort_keys=True), encoding="utf-8")
        tmp.replace(self._path)
