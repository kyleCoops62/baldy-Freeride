#!/bin/bash
# 8 fps frame strips (6x6 tiles, 4.5 s) of key moments, with source timestamps burned in.
cd "$(dirname "$0")"
mkdir -p strips
FF="$HOME/.local/bin/ffmpeg"
FONT=/System/Library/Fonts/Supplemental/Arial.ttf
strip() { # id start_seconds name
  "$FF" -loglevel error -y -ss "$2" -t 4.5 -i "$1.mp4" \
    -vf "fps=8,scale=320:-2,drawtext=fontfile=$FONT:text='%{pts\:hms\:$2}':x=4:y=4:fontsize=14:fontcolor=yellow:box=1:boxcolor=black@0.6,tile=6x6" \
    -frames:v 1 -q:v 4 "strips/$3.jpg"
}
strip RBqQ1jU90tU 209 B_carve
strip RBqQ1jU90tU 137 B_bigair
strip RBqQ1jU90tU 177 B_landing
strip RBqQ1jU90tU 73 B_powder
strip RBqQ1jU90tU 103 B_drop
strip RBqQ1jU90tU 288 B_rail
strip P3HyVD6gqVA 120 A_railswap
strip P3HyVD6gqVA 267 A_butter
strip P3HyVD6gqVA 311 A_flip
ls strips
