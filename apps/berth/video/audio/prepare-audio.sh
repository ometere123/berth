#!/usr/bin/env bash
set -euo pipefail
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "$script_dir/.." && pwd)"
ffmpeg -y -loglevel error -i "$script_dir/berth-narration-source.mp3" -filter:a atempo=1.05 -q:a 2 "$root/public/audio/vo-main.mp3"
python3 "$script_dir/build-captions.py"
ffmpeg -y -loglevel error -f lavfi -i "sine=frequency=660:duration=0.12" -af "volume=0.06,afade=t=out:st=0.02:d=0.1" -ar 44100 "$root/public/audio/soft-tick.wav"
ffmpeg -y -loglevel error -f lavfi -i "sine=frequency=176:duration=0.75" -af "volume=0.10,afade=t=in:st=0:d=0.06,afade=t=out:st=0.22:d=0.5" -ar 44100 "$root/public/audio/warm-pulse.wav"
