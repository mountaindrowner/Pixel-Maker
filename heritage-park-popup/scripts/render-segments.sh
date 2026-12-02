#!/usr/bin/env bash
# Resumable export: renders the piece in 4 s segments (skipping finished ones), then joins them
# and muxes the offline-rendered soundtrack. Safe to re-run after an interruption.
#   W=1920 H=1080 FPS=60 bash scripts/render-segments.sh [--gpu]
set -euo pipefail
W="${W:-1920}"; H="${H:-1080}"; FPS="${FPS:-60}"; SEG="${SEG:-4}"; DUR="${DUR:-24}"
mkdir -p out/segments
for ((s=0; s<DUR; s+=SEG)); do
  name="seg_${H}p_$(printf %02d $s)"
  [ -f "out/segments/$name.mp4" ] && { echo "skip $name"; continue; }
  node scripts/render.mjs --w "$W" --h "$H" --fps "$FPS" --start "$s" --dur "$SEG" --noaudio --out out/segments --name "$name" "$@"
done
# soundtrack: render a single frame with audio on (the WAV covers the whole piece)
[ -f out/audio.wav ] && [ out/audio.wav -nt scripts/render.mjs ] || node scripts/render.mjs --w 320 --h 180 --fps 10 --dur 0.1 --name audio-probe "$@"
rm -f out/audio-probe.mp4
ls out/segments/seg_${H}p_*.mp4 | sed "s#^out/segments/#file '#; s#\$#'#" > out/segments/list_${H}.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i out/segments/list_${H}.txt -i out/audio.wav -c:v copy -c:a aac -b:a 320k -shortest -movflags +faststart "out/christmas-heritage-park-${H}p.mp4"
echo "wrote out/christmas-heritage-park-${H}p.mp4"
