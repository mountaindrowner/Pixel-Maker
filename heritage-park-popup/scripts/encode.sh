#!/usr/bin/env bash
# Encode PNG frames written by `node scripts/render.mjs --png` (spec §10.2).
set -euo pipefail
FPS="${FPS:-60}"
mkdir -p out
ffmpeg -y -framerate "$FPS" -i frames/f_%05d.png -i out/audio.wav \
  -c:v libx264 -preset slow -crf 14 -pix_fmt yuv420p -movflags +faststart \
  -c:a aac -b:a 320k -shortest out/christmas-heritage-park-4k.mp4

ffmpeg -y -i out/christmas-heritage-park-4k.mp4 -vf scale=1920:1080:flags=lanczos \
  -c:v libx264 -preset slow -crf 16 -c:a copy out/christmas-heritage-park-1080p.mp4
