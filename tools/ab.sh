# sh tools/ab.sh flower ref crop shots [w h]
node tools/lab.mjs $1 "$4" shots/tmp4/a ${5:-1000} ${6:-1250} ${7:-1} "${8:-raw}" && node tools/crop.mjs shots/tmp4/v.png 1300 "referans/$2:$3" shots/tmp4/a.png
