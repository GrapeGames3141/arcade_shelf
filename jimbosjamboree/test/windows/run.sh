#!/bin/bash
# Opens a page in Chromium for Windows on Direct3D 11 and says how it went. Run setup.sh once first.
#   run.sh <page.html> [query] [seconds] [script.js]        e.g. run.sh ../../jimbosjamboree.html "q=high" 40
# Stops early when the page logs DONE or loses its 3D context. GUARD = seconds the graphics process may hang (default 6; real browsers: 10 or more).
W=${W:-/tmp/d3d}; HERE=$(cd "$(dirname "$0")" && pwd); PAGE=$(realpath "$1"); Q=${2:-x=1}; S=${3:-40}; D=$(dirname "$(ls "$W"/cr/*/chrome.exe)")
CLEAN="env -i HOME=/root PATH=/usr/bin:/bin WINEPREFIX=$W/prefix DISPLAY=:77 WINEDEBUG=-all LIBGL_ALWAYS_SOFTWARE=1"
pgrep -f "Xvfb :77" > /dev/null || { (Xvfb :77 -screen 0 1280x800x24 +extension GLX > /dev/null 2>&1 &); sleep 1; }
rm -rf "$W/profile" "$W"/fail*.hlsl; : > "$W/page.log"; : > "$W/fxc.log"; : > "$W/gpu-starts.log"
python3 "$HERE/serve.py" "$PAGE" "$W" "${4:-}" & SRV=$!; sleep 1; kill -0 $SRV 2> /dev/null || { echo "The page server did not start (is port 9555 in use?)"; exit 1; }
(cd "$D" && exec $CLEAN WINEDLLOVERRIDES="d3dcompiler_47=n;windows.ui=" timeout $((S + 12)) /usr/lib/wine/wine64 chrome.exe --headless=old --no-sandbox --disable-gpu-sandbox --ignore-gpu-blocklist --use-gl=angle --use-angle=d3d11 \
  --gpu-watchdog-timeout-seconds=${GUARD:-6} --disable-direct-composition --disable-gpu-compositing --user-data-dir="Z:$(echo "$W" | tr / '\\')\\profile" --no-first-run --disable-extensions --window-size=640,400 --dump-dom --timeout=$((S * 1000)) "http://127.0.0.1:9555/g?$Q&hold=$S") > "$W/browser.log" 2>&1 & B=$!
for _ in $(seq 1 "$S"); do sleep 1; grep -q "DONE\|CONTEXT LOST\|NOT AVAILABLE" "$W/page.log" && break; done; sleep 1
kill $B $SRV 2> /dev/null; $CLEAN /usr/lib/wine/wineserver -k 2> /dev/null || $CLEAN wineserver -k 2> /dev/null
grep -v "^$" "$W/page.log" | cut -d' ' -f2- | cut -c1-220
awk '{for (i = 1; i <= NF; i++) if ($i == "thread") h = $(i + 1); n++; s += $2; if ($2 > m) { m = $2; w = $0 } if (/FAILED/) f++} END {printf "shaders built: %d, failed: %d, %.1f s in all, longest %.1f s (%s)\n", n, f, s, m, substr(w, 1, 90)}' "$W/fxc.log"
echo "graphics process: started $(wc -l < "$W/gpu-starts.log") time(s), crashed $(grep -c 'GPU process has crashed' "$W/browser.log") time(s). Logs and pictures: $W"
