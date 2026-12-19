#!/usr/bin/env python3
"""Generate timestamped subtitles from the saved single-take voice alignment."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
alignment = json.loads((ROOT / "audio" / "alignment.json").read_text())
rate = float(alignment["playback_rate"])


def timestamp(seconds: float, separator: str) -> str:
    milliseconds = round(seconds * 1000)
    hours, remainder = divmod(milliseconds, 3_600_000)
    minutes, remainder = divmod(remainder, 60_000)
    whole_seconds, millis = divmod(remainder, 1000)
    return f"{hours:02}:{minutes:02}:{whole_seconds:02}{separator}{millis:03}"


def wrap(text: str, width: int = 64) -> str:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = f"{current} {word}".strip()
        if len(candidate) > width and current:
            lines.append(current)
            current = word
        else:
            current = candidate
    if current:
        lines.append(current)
    if len(lines) > 2:
        mid = len(words) // 2
        return " ".join(words[:mid]) + "\n" + " ".join(words[mid:])
    return "\n".join(lines)


cues = [
    {
        "start": float(sentence["start"]) / rate,
        "end": float(sentence["end"]) / rate,
        "text": sentence["text"],
    }
    for sentence in alignment["sentences"]
]
srt = "\n\n".join(
    f"{index}\n{timestamp(cue['start'], ',')} --> {timestamp(cue['end'], ',')}\n{wrap(cue['text'])}"
    for index, cue in enumerate(cues, 1)
) + "\n"
vtt = "WEBVTT\n\n" + "\n\n".join(
    f"{timestamp(cue['start'], '.')} --> {timestamp(cue['end'], '.')}\n{wrap(cue['text'])}"
    for cue in cues
) + "\n"
(ROOT / "out").mkdir(exist_ok=True)
(ROOT / "out" / "berth-demo.srt").write_text(srt)
(ROOT / "out" / "berth-demo.vtt").write_text(vtt)
print(f"Wrote {len(cues)} synchronized cues; audio/video duration {alignment['rendered_duration_seconds']:.3f}s")
