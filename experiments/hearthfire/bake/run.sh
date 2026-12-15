#!/bin/sh
# Full bake, about 40 minutes on two CPU cores. Needs: pip install bpy opencv-python OpenEXR pillow numpy, and gcc.
# Five horizontal strips keep memory under 5 GB. Strips are numbered bottom to top.
cd "$(dirname "$0")"
gcc -O3 -march=native -ffast-math -shared -fPIC noise.c -o libnoise.so -lm
for m in "mask 24 .05" "beauty 72 .025"; do set -- $m
 for i in 0 1 2 3 4; do a=$(python3 -c "print($i/5)"); b=$(python3 -c "print(($i+1)/5)")
  [ -f $1_$i.exr ] || python3 scene.py --q 1 --res 2400 --spp $2 --th $3 --mode $1 --border 0,1,$a,$b --out $1_$i
 done
done
python3 encode.py beauty_0.exr,beauty_1.exr,beauty_2.exr,beauty_3.exr,beauty_4.exr mask_0.exr,mask_1.exr,mask_2.exr,mask_3.exr,mask_4.exr ../art 89
