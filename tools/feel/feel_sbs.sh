#!/bin/bash
# Before/after side-by-side for the freeride feel loop: one row of frames from each capture dir (same scenario, cam, frame numbers),
# optionally with a row of reference footage on top. Needs ffmpeg.
# tools/feel/feel_sbs.sh <out.jpg> <scenario_cam> "<frame idx list>" <beforeDir> <afterDir> [refStrip.jpg]
#   e.g. tools/feel/feel_sbs.sh sbs_blue.jpg blue_chase "8 9 10 11" cap/main cap/new
set -e
out=$1; sc=$2; idx=$3; A=$4; B=$5; ref=$6
tmp=$(mktemp -d)
row() { # dir label -> tmp/label.jpg
  local files=(); for i in $idx; do f=$(ls "$1"/${sc}_*.jpg | sed -n "$((i+1))p"); files+=(-i "$f"); done
  local n=${#files[@]}; n=$((n/2))
  ffmpeg -loglevel error -y "${files[@]}" -filter_complex "$(for k in $(seq 0 $((n-1))); do printf "[$k:v]crop=${CROP:-640:480:320:140},scale=400:-1[v$k];"; done)$(for k in $(seq 0 $((n-1))); do printf "[v$k]"; done)hstack=inputs=$n,drawtext=text='$2':x=8:y=8:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.6" "$tmp/$2.jpg" 2>/dev/null
}
row "$A" before; row "$B" after
if [ -n "$ref" ]; then
  w=$(ffprobe -v error -show_entries stream=width -of csv=p=0 "$tmp/before.jpg")
  ffmpeg -loglevel error -y -i "$ref" -vf "scale=$w:-1,drawtext=text='reference':x=8:y=8:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.6" "$tmp/ref.jpg" 2>/dev/null
  ffmpeg -loglevel error -y -i "$tmp/ref.jpg" -i "$tmp/before.jpg" -i "$tmp/after.jpg" -filter_complex vstack=inputs=3 "$out" 2>/dev/null
else
  ffmpeg -loglevel error -y -i "$tmp/before.jpg" -i "$tmp/after.jpg" -filter_complex vstack=inputs=2 "$out" 2>/dev/null
fi
rm -r "$tmp"; echo "$out"
