#!/bin/bash
# Pictures of places on a track: test/place.sh "['hay',{},'gold',()=>[[s,lat,height,lookahead,fov],...]]" name [quality] [w h]
D=$(cd "$(dirname "$0")" && pwd); mkdir -p "$D/out"
sed "s|const E9=__ENV__;|const E9=$1;|; s|__NAME__|$2|" "$D/place.js" > "$D/out/place-run.js"
timeout 118 python3 "$D/lab.py" "$D/out/place-run.js" ${3:-2} ${4:-860} ${5:-484} 2>&1 | grep -v "agent-proxy\|^$\|accounts.google\|If a host\|Allowed domains\|Use the Read" | head -24
