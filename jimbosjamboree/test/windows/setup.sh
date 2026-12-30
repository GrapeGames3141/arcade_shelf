#!/bin/bash
# One-time setup of the Windows check on a Linux machine: Chromium for Windows under Wine, drawing through Direct3D 11
# with Microsoft's own shader compiler. About 5 minutes and 1.5 GB in $W (default /tmp/d3d). Not needed on a Windows PC.
set -e; W=${W:-/tmp/d3d}; HERE=$(cd "$(dirname "$0")" && pwd); mkdir -p "$W/cr"
V=131.0.6778.85-1.1; URL=https://github.com/ungoogled-software/ungoogled-chromium-windows/releases/download/$V/ungoogled-chromium_${V}_windows_x64.zip
which wine64-stable x86_64-w64-mingw32-gcc Xvfb unzip > /dev/null 2>&1 && ls /usr/share/wine/fonts > /dev/null 2>&1 || { apt-get update -qq; DEBIAN_FRONTEND=noninteractive apt-get install -y -qq wine wine64 fonts-wine fonts-liberation gcc-mingw-w64-x86-64 xvfb unzip > /dev/null; }
[ -f "$W/cr.zip" ] || curl -sL -o "$W/cr.zip" "$URL"
ls "$W"/cr/*/chrome.exe > /dev/null 2>&1 || unzip -q -o "$W/cr.zip" -d "$W/cr"
D=$(ls -d "$W"/cr/*/)
# stand-in 1: logs every shader build, then hands it to Microsoft's compiler
[ -f "$D/d3dc_real.dll" ] || cp "$D/D3DCompiler_47.dll" "$D/d3dc_real.dll"; x86_64-w64-mingw32-gcc -O2 -shared -DOUT="\"Z:$(echo "$W" | tr / '\\' | sed 's/\\/\\\\/g')\"" -o "$D/D3DCompiler_47.dll" "$HERE/compiler-log.c"
# stand-in 2: leaves the browser's hang guard on, which --headless would switch off
[ -f "$D/chrome_elf_real.dll" ] || cp "$D/chrome_elf.dll" "$D/chrome_elf_real.dll"
{ echo "LIBRARY chrome_elf.dll"; echo EXPORTS; x86_64-w64-mingw32-objdump -p "$D/chrome_elf_real.dll" | sed -n '/\[Ordinal\/Name Pointer\]/,/^$/p' | grep '\[ *[0-9]*\] ' | awk '{print $NF}' | while read -r n; do echo "  $n = chrome_elf_real.$n"; done; } > "$W/elf.def"
x86_64-w64-mingw32-gcc -O2 -shared -DOUT="\"Z:$(echo "$W" | tr / '\\' | sed 's/\\/\\\\/g')\"" -o "$D/chrome_elf.dll" "$HERE/guard-on.c" "$W/elf.def"
pgrep -f "Xvfb :77" > /dev/null || (Xvfb :77 -screen 0 1280x800x24 +extension GLX > /dev/null 2>&1 &); sleep 1
# Wine needs a bare environment here: inherited variables stop it from starting
CLEAN="env -i HOME=/root PATH=/usr/bin:/bin WINEPREFIX=$W/prefix DISPLAY=:77 WINEDEBUG=-all WINEDLLOVERRIDES=mscoree=;mshtml="
[ -f "$W/prefix/system.reg" ] || { $CLEAN /usr/lib/wine/wine64 wineboot -i > /dev/null 2>&1 || true; $CLEAN /usr/lib/wine/wineserver -w 2> /dev/null || $CLEAN wineserver -w 2> /dev/null || true; }
[ -f "$W/prefix/system.reg" ] && echo "ready: $W" || echo "Wine did not start"
