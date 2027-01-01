#!/bin/bash
# Balance table: the stand-in driver over whole series, and a slow-handed beginner over single races. bash test/bal.sh
cd "$(dirname "$0")/.."; run() { timeout 560 node test/sim.js cup.js $1 $2 $3 | tail -1; }; nov() { BR=$4 timeout 300 node test/sim.js novice.js $1 $2 $3 | tail -1 | sed "s/^/beginner, hands $3 s, /"; }
(run 8 easy .88; run 8 mid .92; run 8 hard .96) & (nov easy 3 .22 .62; nov easy 3 .14 .34; nov mid 3 .14 .34; nov hard 3 .14 .34) & wait
