"""One scan: search every source, score new listings, send the best to Telegram."""

from __future__ import annotations

import logging
import sys
import time
from dataclasses import dataclass, replace
from typing import Callable, Iterable, Protocol

from bonplan.catalog import Catalog
from bonplan.config import ConfigError, Settings
from bonplan.formatter import format_alert
from bonplan.ia import AiError, Analyzer, ClaudeAnalyzer, Verdict
from bonplan.journal import DealJournal
from bonplan.models import Evaluation, Grade, Listing
from bonplan.scoring import ScoringRules, evaluate
from bonplan.sources import EbaySource, Source, SourceError, VintedSource
from bonplan.state import SeenStore
from bonplan.telegram import TelegramClient, TelegramError

log = logging.getLogger("bonplan")
DELAY_BETWEEN_REQUESTS = 1.5
DELAY_BETWEEN_MESSAGES = 1.0


class Sender(Protocol):
    def send(self, html: str, image_url: str | None = None) -> None:
        ...


@dataclass(frozen=True)
class RunReport:
    fetched: int
    new: int
    candidates: int
    sent: int
    errors: tuple[str, ...]


def search_queries(catalog: Catalog) -> list[str]:
    return [name.lower() for name in catalog.model_names]


def collect(
    sources: Iterable[Source], queries: list[str], sleep: Callable[[float], None]
) -> tuple[list[Listing], list[str]]:
    listings: dict[str, Listing] = {}
    errors: list[str] = []
    for source in sources:
        for query in queries:
            try:
                for listing in source.search(query):
                    listings.setdefault(listing.key, listing)
            except SourceError as exc:
                errors.append(f"{source.name}: {exc}")
                log.warning("%s « %s » : %s", source.name, query, exc)
                break  # The source is down or blocking: skip its other queries.
            sleep(DELAY_BETWEEN_REQUESTS)
    return list(listings.values()), errors


def select(
    listings: Iterable[Listing], catalog: Catalog, rules: ScoringRules, send_blocked: bool
) -> list[Evaluation]:
    evaluations = [e for e in (evaluate(l, catalog, rules) for l in listings) if e]
    if not send_blocked:
        evaluations = [e for e in evaluations if e.grade is not Grade.BLOQUE]
    return sorted(evaluations, key=lambda e: (e.score, e.margin), reverse=True)


def with_ai(evaluation: Evaluation, analyzer: Analyzer | None, errors: list[str]) -> Evaluation:
    """Attach Claude's opinion; on failure the alert is still sent without it."""
    if analyzer is None:
        return evaluation
    try:
        return replace(evaluation, ai=analyzer.analyze(evaluation))
    except AiError as exc:
        errors.append(f"IA: {exc}")
        log.warning("IA « %s » : %s", evaluation.listing.title, exc)
        return evaluation


def run(
    settings: Settings,
    sources: list[Source],
    sender: Sender,
    store: SeenStore,
    catalog: Catalog,
    sleep: Callable[[float], None] | None = None,
    analyzer: Analyzer | None = None,
    journal: DealJournal | None = None,
) -> RunReport:
    sleep = sleep or time.sleep
    listings, errors = collect(sources, search_queries(catalog), sleep)
    fresh = [l for l in listings if l.key not in store]
    chosen = select(fresh, catalog, settings.rules, settings.send_blocked)

    sent_keys: set[str] = set()
    off_topic: set[str] = set()
    for evaluation in chosen[: settings.max_alerts_per_run]:
        evaluation = with_ai(evaluation, analyzer, errors)
        if evaluation.ai and evaluation.ai.verdict is Verdict.HORS_SUJET:
            log.info("IA : hors sujet, ignorée — %s", evaluation.listing.title)
            store.add(evaluation.listing.key)
            off_topic.add(evaluation.listing.key)
            continue
        try:
            sender.send(format_alert(evaluation), evaluation.listing.image_url or None)
        except TelegramError as exc:
            errors.append(f"Telegram: {exc}")
            log.error("Telegram : %s", exc)
            break  # Unsent alerts stay unseen and are retried next run.
        store.add(evaluation.listing.key)
        sent_keys.add(evaluation.listing.key)
        sleep(DELAY_BETWEEN_MESSAGES)

    # Listings that were not worth an alert are not re-scored every run.
    chosen_keys = {e.listing.key for e in chosen}
    for listing in fresh:
        if listing.key not in chosen_keys:
            store.add(listing.key)
    store.save()
    if journal is not None:
        journal.record([e for e in chosen if e.listing.key not in off_topic], sent_keys)
        journal.save()
    return RunReport(len(listings), len(fresh), len(chosen), len(sent_keys), tuple(errors))


class ConsoleSender:
    """DRY_RUN: print alerts instead of sending them."""

    def send(self, html: str, image_url: str | None = None) -> None:
        if image_url:
            print(f"[photo] {image_url}")
        print(html, end="\n\n" + "-" * 40 + "\n\n")


def build_sources(settings: Settings) -> list[Source]:
    sources: list[Source] = []
    if settings.ebay_enabled:
        sources.append(EbaySource(settings.ebay_client_id, settings.ebay_client_secret))
    if settings.enable_vinted:
        sources.append(VintedSource(proxy_url=settings.vinted_proxy_url or None))
    return sources


def build_analyzer(settings: Settings) -> Analyzer | None:
    if not settings.ia_enabled:
        return None
    return ClaudeAnalyzer(settings.ia_api_key, settings.ia_model, settings.ia_base_url)


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    try:
        settings = Settings.from_env()
        catalog = Catalog.from_yaml(settings.cotes_path)
    except (ConfigError, ValueError, OSError) as exc:
        log.error("Configuration invalide : %s", exc)
        return 2
    sender: Sender = (
        ConsoleSender()
        if settings.dry_run
        else TelegramClient(settings.telegram_token, settings.telegram_chat_id)
    )
    # Read by the dashboard that .github/workflows/alertes.yml publishes on GitHub Pages.
    journal = DealJournal(settings.state_path.with_name("annonces.json"))
    report = run(
        settings, build_sources(settings), sender, SeenStore(settings.state_path), catalog,
        analyzer=build_analyzer(settings),
        journal=journal,
    )
    log.info(
        "%d annonces, %d nouvelles, %d bons plans, %d alertes envoyées",
        report.fetched, report.new, report.candidates, report.sent,
    )
    # Fail the job only when nothing at all could be fetched.
    return 1 if report.errors and report.fetched == 0 else 0


if __name__ == "__main__":
    sys.exit(main())
