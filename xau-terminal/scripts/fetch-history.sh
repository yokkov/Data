#!/usr/bin/env bash
# Download Coinbase PAXG-USD H1 candles from a start date to now, for scripts/backtest.js.
# Usage: bash xau-terminal/scripts/fetch-history.sh 2025-05-01 history.json
# Output: one JSON array [[ms, open, high, low, close, volume], ...], oldest first.
set -euo pipefail

START="${1:?start date YYYY-MM-DD}"
OUT="${2:?output file}"
STEP_HOURS=300 # Coinbase returns at most 300 candles per request
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

t=$(date -u -d "$START" +%s)
end=$(date -u +%s)
i=0
while [ "$t" -lt "$end" ]; do
  t2=$((t + STEP_HOURS * 3600))
  [ "$t2" -gt "$end" ] && t2=$end
  from=$(date -u -d "@$t" +%Y-%m-%dT%H:%M:%SZ)
  to=$(date -u -d "@$t2" +%Y-%m-%dT%H:%M:%SZ)
  curl -sS -f -m 30 --retry 3 --retry-delay 2 -A "xau-terminal-backtest" \
    "https://api.exchange.coinbase.com/products/PAXG-USD/candles?granularity=3600&start=$from&end=$to" \
    -o "$TMP/$(printf %05d "$i").json"
  i=$((i + 1))
  t=$t2
  sleep 0.35
done

# Coinbase rows are [time_s, low, high, open, close, volume], newest first: merge, dedupe, reorder.
node -e '
const fs = require("fs");
const dir = process.argv[1];
const rows = new Map();
for (const f of fs.readdirSync(dir)) for (const r of JSON.parse(fs.readFileSync(dir + "/" + f, "utf8"))) rows.set(r[0], r);
const out = [...rows.values()].sort((a, b) => a[0] - b[0]).map((r) => [r[0] * 1000, r[3], r[2], r[1], r[4], r[5]]);
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log(out.length + " bougies H1, " + new Date(out[0][0]).toISOString() + " → " + new Date(out[out.length - 1][0]).toISOString());
' "$TMP" "$OUT"
