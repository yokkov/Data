# Project memory

Durable notes and decisions for this repository. Add an entry when a decision is made.

## Decisions

- 2026-12-02: Installed ECC (plugin `ecc@ecc`, v2.2.3) at project scope, with the common rule pack.
- 2026-12-02: Imported the XAU/USD terminal (AI Studio export) into `terminal/`. Replaced the self-validating synthetic setup with SMC detection on real OHLC candles (Twelve Data, server-side key, 60 s cache); removed seeded fake trades; fixed inverse macro indicators, min-lot risk overshoot and TP2 < TP1.
