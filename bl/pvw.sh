#!/bin/bash
# pvw.sh out color cars... : 저해상도로 만들고 두 갈래로 렌더
cd /home/user/-/bl; out=$1;col=$2;shift 2
printf "%s\n" "$@" | xargs -P2 -I{} sh -c '[ -n "$NOB" ] || python3 cars.py car_{} /tmp/car_{}.json fast ${Q:-1} ${KK} 2>&1 | tail -2'
printf "%s\n" "$@" | xargs -P2 -I{} sh -c "D=\${D:-/tmp} python3 prev.py /tmp/pv_{}.png 400 230 8 '$col' car_{} 2>&1 | grep -i 'error' "
python3 - $out "$@" <<'P'
import sys;from PIL import Image
I=[Image.open(f'/tmp/pv_{k}.png') for k in sys.argv[2:]];C=Image.new('RGB',(I[0].width,sum(i.height for i in I)));y=0
for i in I:C.paste(i,(0,y));y+=i.height
C.save(sys.argv[1])
P
