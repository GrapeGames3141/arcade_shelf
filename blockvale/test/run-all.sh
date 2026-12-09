#!/bin/sh
# Blockvale checks: every item reachable in Adventure, every recipe through the real crafting book,
# every block placed, every vehicle and ride driven, foods, tools, buckets, animal pens and breeding,
# save and reload. Needs Playwright and Chromium. Screenshots go to the folder given (default /tmp).
# Usage: sh blockvale/test/run-all.sh [shot-folder]   (from the repository root)
cd "$(dirname "$0")/../.." || exit 1
PORT=${BV_PORT:-8790}; OUT=${1:-/tmp}
python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 & SRV=$!; sleep 1
for t in audit craftall placeall play pen phone icons; do echo "== $t"; BV_PORT=$PORT node "blockvale/test/$t.js" "$OUT" || echo "!! $t failed"; done
kill $SRV
