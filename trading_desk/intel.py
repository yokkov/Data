"""Base de données d'infos marché (SQLite) : macro US, calendrier économique, actualités.

Sources :
- BLS (emploi, chômage, inflation) : API publique, clé optionnelle (BLS_API_KEY).
- FRED (taux, dollar) : clé gratuite requise (FRED_API_KEY), sinon ignoré.
- Calendrier et actualités : recherche web de Claude.

Usage : `python -m trading_desk.intel` pour mettre à jour et afficher le résumé.
"""

from __future__ import annotations

import argparse
import logging
import os
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Iterable, Sequence

from pydantic import BaseModel, Field

from .http_client import HttpClient, HttpError
from .llm import LLM, LLMError
from .models import Frozen

logger = logging.getLogger("trading_desk.intel")

BLS_URL = "https://api.bls.gov/publicAPI/v2/timeseries/data/"
FRED_URL = "https://api.stlouisfed.org/fred/series/observations"

BLS_SERIES = {
    "CES0000000001": "Emplois non agricoles (NFP, milliers)",
    "LNS14000000": "Taux de chômage US (%)",
    "CUSR0000SA0": "Inflation CPI (indice)",
    "CES0500000003": "Salaire horaire moyen ($)",
}
FRED_SERIES = {
    "DGS10": "Taux US 10 ans (%)",
    "DFII10": "Taux réel US 10 ans (%)",
    "DTWEXBGS": "Indice dollar large",
    "DFF": "Taux des Fed Funds (%)",
}
HIGH = "haute"

SCHEMA = """
CREATE TABLE IF NOT EXISTS macro (
  series_id TEXT NOT NULL, period TEXT NOT NULL, value REAL NOT NULL,
  label TEXT NOT NULL, source TEXT NOT NULL, fetched_at TEXT NOT NULL,
  PRIMARY KEY (series_id, period)
);
CREATE TABLE IF NOT EXISTS events (
  time TEXT NOT NULL, name TEXT NOT NULL, country TEXT NOT NULL, importance TEXT NOT NULL,
  forecast TEXT, previous TEXT, actual TEXT, fetched_at TEXT NOT NULL,
  PRIMARY KEY (time, name)
);
CREATE TABLE IF NOT EXISTS news (
  id INTEGER PRIMARY KEY AUTOINCREMENT, time TEXT NOT NULL, topic TEXT NOT NULL, text TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS updates (source TEXT PRIMARY KEY, time TEXT NOT NULL, status TEXT NOT NULL);
"""


class Observation(Frozen):
    series_id: str
    period: str = Field(description="AAAA-MM ou AAAA-MM-JJ")
    value: float
    label: str
    source: str


class EconomicEvent(BaseModel):
    time: datetime = Field(description="Date et heure de publication, avec fuseau (ISO 8601)")
    name: str = Field(description="Nom de l'indicateur, ex. Non-Farm Payrolls")
    country: str = Field(description="Code pays, ex. US")
    importance: str = Field(description="haute, moyenne ou basse")
    forecast: str | None = None
    previous: str | None = None
    actual: str | None = None


class EventList(BaseModel):
    events: list[EconomicEvent]


class IntelRepository:
    """Accès à la base. Requêtes paramétrées uniquement."""

    def __init__(self, path: Path | str):
        self.path = Path(path)
        if str(path) != ":memory:":
            self.path.parent.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(str(path))
        self.conn.row_factory = sqlite3.Row
        self.conn.executescript(SCHEMA)

    def close(self) -> None:
        self.conn.close()

    def upsert_observations(self, rows: Iterable[Observation], now: datetime) -> int:
        data = [(r.series_id, r.period, r.value, r.label, r.source, now.isoformat()) for r in rows]
        with self.conn:
            self.conn.executemany(
                "INSERT INTO macro VALUES (?,?,?,?,?,?) ON CONFLICT(series_id, period) "
                "DO UPDATE SET value=excluded.value, fetched_at=excluded.fetched_at",
                data,
            )
        return len(data)

    def latest_macro(self) -> list[dict]:
        """Pour chaque série : dernière valeur et la précédente."""
        rows = self.conn.execute(
            "SELECT series_id, period, value, label, source FROM macro ORDER BY series_id, period DESC"
        ).fetchall()
        out: dict[str, dict] = {}
        for r in rows:
            item = out.setdefault(r["series_id"], {"series_id": r["series_id"], "label": r["label"],
                                                   "source": r["source"], "period": r["period"],
                                                   "value": r["value"], "previous": None})
            if item["period"] != r["period"] and item["previous"] is None:
                item["previous"] = r["value"]
        return list(out.values())

    def upsert_events(self, events: Iterable[EconomicEvent], now: datetime) -> int:
        data = [(_iso(e.time), e.name, e.country.upper(), e.importance.lower(), e.forecast, e.previous,
                 e.actual, now.isoformat()) for e in events]
        with self.conn:
            self.conn.executemany(
                "INSERT INTO events VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(time, name) DO UPDATE SET "
                "importance=excluded.importance, forecast=excluded.forecast, previous=excluded.previous, "
                "actual=excluded.actual, fetched_at=excluded.fetched_at",
                data,
            )
        return len(data)

    def events_between(self, start: datetime, end: datetime) -> list[dict]:
        rows = self.conn.execute(
            "SELECT time, name, country, importance, forecast, previous, actual FROM events "
            "WHERE time >= ? AND time <= ? ORDER BY time",
            (_iso(start), _iso(end)),
        ).fetchall()
        return [dict(r) for r in rows]

    def add_news(self, topic: str, text: str, now: datetime) -> None:
        with self.conn:
            self.conn.execute("INSERT INTO news (time, topic, text) VALUES (?,?,?)", (now.isoformat(), topic, text))

    def recent_news(self, limit: int = 5) -> list[dict]:
        rows = self.conn.execute("SELECT time, topic, text FROM news ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
        return [dict(r) for r in rows]

    def mark_update(self, source: str, now: datetime, status: str) -> None:
        with self.conn:
            self.conn.execute(
                "INSERT INTO updates VALUES (?,?,?) ON CONFLICT(source) DO UPDATE SET time=excluded.time, "
                "status=excluded.status",
                (source, now.isoformat(), status),
            )

    def last_update(self, source: str) -> datetime | None:
        row = self.conn.execute("SELECT time FROM updates WHERE source = ?", (source,)).fetchone()
        return datetime.fromisoformat(row["time"]) if row else None


def _iso(moment: datetime) -> str:
    """Toujours en UTC pour que les comparaisons de texte soient justes."""
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=timezone.utc)
    return moment.astimezone(timezone.utc).isoformat()


# --- Récupération -----------------------------------------------------------


def fetch_bls(http: HttpClient, start_year: int, end_year: int, key: str | None = None) -> list[Observation]:
    body = {"seriesid": list(BLS_SERIES), "startyear": str(start_year), "endyear": str(end_year)}
    if key:
        body["registrationkey"] = key
    status, payload = http.request("POST", BLS_URL, json_body=body)
    if status != 200 or not isinstance(payload, dict) or payload.get("status") != "REQUEST_SUCCEEDED":
        raise HttpError(status, f"BLS : {payload.get('message') if isinstance(payload, dict) else payload}")
    rows: list[Observation] = []
    for series in payload.get("Results", {}).get("series", []):
        sid = series.get("seriesID")
        for item in series.get("data", []):
            period = item.get("period", "")
            if not period.startswith("M") or period == "M13":
                continue
            try:
                value = float(item["value"])
            except (KeyError, ValueError):
                continue
            rows.append(Observation(series_id=sid, period=f"{item['year']}-{period[1:]}", value=value,
                                    label=BLS_SERIES.get(sid, sid), source="BLS"))
    return rows


def fetch_fred(http: HttpClient, key: str, limit: int = 30) -> list[Observation]:
    rows: list[Observation] = []
    for sid, label in FRED_SERIES.items():
        status, payload = http.request("GET", FRED_URL, params={
            "series_id": sid, "api_key": key, "file_type": "json", "sort_order": "desc", "limit": limit,
        })
        if status != 200 or not isinstance(payload, dict):
            raise HttpError(status, f"FRED {sid}")
        for obs in payload.get("observations", []):
            if obs.get("value") in (None, "."):
                continue
            rows.append(Observation(series_id=sid, period=obs["date"], value=float(obs["value"]),
                                    label=label, source="FRED"))
    return rows


CALENDAR_SYSTEM = (
    "Tu es analyste macro. Cherche sur le web le calendrier économique officiel (sources : BLS, BEA, "
    "Réserve fédérale, Investing.com, ForexFactory). Donne les dates et heures exactes avec le fuseau."
)


def fetch_calendar(llm: LLM, now: datetime) -> list[EconomicEvent]:
    """Recherche web puis extraction structurée (deux appels distincts)."""
    found = llm.research(
        CALENDAR_SYSTEM,
        f"Nous sommes le {now:%Y-%m-%d %H:%M} UTC. Liste les publications économiques américaines des 7 "
        "prochains jours et des 2 derniers jours qui font bouger l'or (emploi NFP, chômage, CPI, PCE, "
        "décision et discours de la Fed, PIB, ISM, inscriptions au chômage) avec prévision, précédent "
        "et résultat s'il est publié.",
    )
    extracted = llm.structured(
        "Extrais les événements du texte, sans en inventer. Heures converties en UTC.",
        found,
        EventList,
    )
    return extracted.events


NEWS_SYSTEM = (
    "Tu es journaliste marchés. Résume en 5 puces max l'actualité des dernières 24 h qui compte pour "
    "l'or (XAUUSD) : dollar, taux, Fed, géopolitique, banques centrales. Cite les sources."
)


def refresh_intel(
    repo: IntelRepository,
    http: HttpClient,
    llm: LLM | None,
    now: datetime,
    fred_key: str | None = None,
    bls_key: str | None = None,
) -> dict[str, str]:
    """Met à jour chaque source ; une source en panne n'empêche pas les autres."""
    report: dict[str, str] = {}

    def run(source: str, action) -> None:
        try:
            report[source] = action()
            repo.mark_update(source, now, "ok")
        except (HttpError, LLMError, ValueError) as exc:
            logger.warning("%s : %s", source, exc)
            report[source] = f"erreur : {exc}"
            repo.mark_update(source, now, "erreur")

    run("bls", lambda: f"{repo.upsert_observations(fetch_bls(http, now.year - 1, now.year, bls_key), now)} valeurs")
    if fred_key:
        run("fred", lambda: f"{repo.upsert_observations(fetch_fred(http, fred_key), now)} valeurs")
    else:
        report["fred"] = "ignoré (pas de FRED_API_KEY)"
    if llm is not None:
        run("calendrier", lambda: f"{repo.upsert_events(fetch_calendar(llm, now), now)} événements")

        def news() -> str:
            repo.add_news("or", llm.research(NEWS_SYSTEM, f"Actualité or au {now:%Y-%m-%d %H:%M} UTC."), now)
            return "ok"

        run("actualités", news)
    return report


def is_stale(repo: IntelRepository, now: datetime, max_age: timedelta) -> bool:
    last = repo.last_update("bls")
    return last is None or now - last > max_age


# --- Utilisation par le desk -----------------------------------------------


def imminent_events(repo: IntelRepository, now: datetime, minutes: int) -> list[str]:
    """Annonces US à forte importance dans la fenêtre [maintenant - minutes ; maintenant + minutes]."""
    window = timedelta(minutes=minutes)
    return [
        f"{e['name']} ({e['time'][11:16]} UTC)"
        for e in repo.events_between(now - window, now + window)
        if e["importance"] == HIGH and e["country"] == "US"
    ]


def describe_change(m: dict) -> str:
    """Lecture utile : créations d'emplois du mois, inflation du mois."""
    if m["previous"] is None:
        return ""
    if m["series_id"] == "CES0000000001":
        return f" → {m['value'] - m['previous']:+,.0f} k emplois sur le mois"
    if m["series_id"] == "CUSR0000SA0" and m["previous"]:
        return f" → {(m['value'] / m['previous'] - 1) * 100:+.2f} % sur le mois"
    return ""


def macro_context(repo: IntelRepository, now: datetime) -> str:
    lines = ["Indicateurs (dernière valeur ; précédente) :"]
    for m in repo.latest_macro():
        prev = "" if m["previous"] is None else f" ; préc. {m['previous']:g}"
        lines.append(f"- {m['label']} [{m['period']}] : {m['value']:g}{prev}{describe_change(m)}")
    events = repo.events_between(now - timedelta(days=1), now + timedelta(days=7))
    if events:
        lines.append("Calendrier (UTC) :")
        lines += [
            f"- {e['time'][:16].replace('T', ' ')} {e['name']} ({e['importance']}) prévu {e['forecast'] or '?'} "
            f"préc. {e['previous'] or '?'} réel {e['actual'] or '—'}"
            for e in events[:12]
        ]
    news = repo.recent_news(1)
    if news:
        lines.append(f"Actualité ({news[0]['time'][:16]}) : {news[0]['text'][:1500]}")
    return "\n".join(lines) if len(lines) > 1 else ""


def dashboard_payload(repo: IntelRepository, now: datetime) -> dict:
    return {
        "macro": [{**m, "change": describe_change(m).replace(" → ", "")} for m in repo.latest_macro()],
        "events": repo.events_between(now - timedelta(hours=12), now + timedelta(days=7))[:10],
        "news": repo.recent_news(3),
        "updated": {s: (t.isoformat() if (t := repo.last_update(s)) else None)
                    for s in ("bls", "fred", "calendrier", "actualités")},
    }


def main(argv: Sequence[str] | None = None) -> int:  # pragma: no cover - câblage
    from .http_client import UrllibClient
    from .llm import ClaudeLLM

    parser = argparse.ArgumentParser(prog="trading-desk-intel", description="Met à jour la base d'infos.")
    parser.add_argument("--db", type=Path, default=Path("desk_state/desk.db"))
    parser.add_argument("--no-llm", action="store_true", help="sans calendrier ni actualités (pas d'appel Claude)")
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    now = datetime.now(timezone.utc)
    repo = IntelRepository(args.db)
    llm = None if args.no_llm else ClaudeLLM(effort="low")
    report = refresh_intel(repo, UrllibClient(), llm, now, os.environ.get("FRED_API_KEY"), os.environ.get("BLS_API_KEY"))
    for source, status in report.items():
        print(f"{source:12} {status}")
    print()
    print(macro_context(repo, now) or "Base vide.")
    repo.close()
    return 0


if __name__ == "__main__":  # pragma: no cover
    raise SystemExit(main())
