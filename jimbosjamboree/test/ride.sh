#!/bin/bash
# Does anything flicker on the player's mower?   bash test/ride.sh [quality] [place on the track in m] [race 0-3]
# Same mower, same straight drive every time, rivals out of the way. Picture: test/out/ride.png (lower half = what flickers, x6)
Q=${1:-high}; SS=${2:-120}; TRK=${3:-0}; H=$(cd "$(dirname "$0")" && pwd)
AW="G.lineup();var K={eng:'stock',tire:'stock',exh:'stock',seat:'stock',frame:'stock',odd:'none'};JJ.run(4);var Y=RC.you;Y.kit=K;G.acts[Y.i]=G.actor(Y.rc,K,{},{},Y.i);G.acts[Y.i].load();var a0=TP.at($SS,0);Y.x=a0.x;Y.z=a0.z;Y.yaw=a0.yaw;Y.y=groundY(Y.x,Y.z);Y.pt=Y.rl=0;Y.mud=0;Y.wh=[.047,.047,.047,.047];Y.st=0;JJ.run=(t)=>{RC.M.forEach((m)=>{if(!m.you){m.x=400;m.z=400}});Y.x+=Math.sin(Y.yaw)*12*t;Y.z+=Math.cos(Y.yaw)*12*t};FX.B.length=0;0"
T=${T:-140} bash "$H/f.sh" 720 480 "$Q" "UI.q={who:'skeeter',trk:$TRK,lvl:1};G.quick();0" idle "$AW" "js:$H/ride.js" "var:FLKIMG>ride.png"
