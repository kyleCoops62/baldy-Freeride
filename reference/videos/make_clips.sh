#!/bin/bash
# 480p reference clips of key moments (8 s each, no audio). A = P3HyVD6gqVA (Kodi, Jibbers), B = RBqQ1jU90tU (Jimmy Cruck, Jibbers new build).
cd "$(dirname "$0")"
mkdir -p clips
FF="$HOME/.local/bin/ffmpeg"
clip() { # id start name
  "$FF" -loglevel error -y -ss "$2" -t 8 -i "$1.mp4" -an -vf "scale=-2:480" -c:v libx264 -preset slow -crf 27 -pix_fmt yuv420p -movflags +faststart "clips/$3.mp4"
}
clip RBqQ1jU90tU 208 B01_rail-hop-spin-landing-carve
clip RBqQ1jU90tU 136 B02_rock-bigair-flip-landing
clip RBqQ1jU90tU 176 B03_kicker-runin-pop-flip
clip RBqQ1jU90tU 240 B04_carve-spray-transitions
clip RBqQ1jU90tU 72 B05_hop-then-powder-freeride
clip RBqQ1jU90tU 102 B06_log-rail-180-out-rock-drop
clip RBqQ1jU90tU 287 B07_rock-rail-slide
clip P3HyVD6gqVA 119 A01_rail-swap
clip P3HyVD6gqVA 266 A02_nose-butter-180-switch-360
clip P3HyVD6gqVA 310 A03_backflip
clip P3HyVD6gqVA 224 A04_freeride-rock-drop
clip P3HyVD6gqVA 360 A05_rail-park-270-pretzel
ls -la clips; du -sh clips
