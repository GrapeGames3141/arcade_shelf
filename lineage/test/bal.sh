#!/bin/bash
# usage: test/bal.sh "seeds" [env...]  -> one line per seed: counts at 30/60/120 My in, and the ending
for s in $1; do
  out=$(START=${START:-ichthyostega} EVERY=150 node test/simnode.cjs 1800 ${SCEN:-0} 2 $s 2>&1)
  c=$(echo "$out" | grep -A1 "^t=150s\|^t=300s\|^t=600s\|^t=900s" | grep "Your clade" | sed 's/.*n= *\([0-9]*\) species=\([0-9]*\).*/\1\/\2/' | tr '\n' ' ')
  tot=$(echo "$out" | grep "^t=300s\|^t=900s" | sed 's/.*creatures=\([0-9]*\).*/\1/' | tr '\n' ' ')
  end=$(echo "$out" | grep "^t=" | tail -1 | cut -c1-90)
  me=$(echo "$out" | grep "Your clade" | tail -1 | sed 's/.*\[\(.*\)\]/\1/' | cut -c1-60)
  echo "seed $s you(n/sp @330,300,240,180): $c| all@300,180: $tot| $end | $me"
done
