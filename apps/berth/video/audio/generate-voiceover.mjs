// One ElevenLabs request for the complete narration. The API key is read only
// from ELEVENLABS_API_KEY and is never logged or written to disk.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const audioPath = join(here, 'berth-narration-source.mp3');
const timingPath = join(here, 'alignment.json');
if (existsSync(audioPath) || existsSync(timingPath)) throw new Error('Narration evidence already exists; refusing to regenerate it.');
const apiKey = process.env.ELEVENLABS_API_KEY;
if (!apiKey) throw new Error('ELEVENLABS_API_KEY is not set.');

const raw = readFileSync(join(root, 'VO_SCRIPT.md'), 'utf8').trim();
const spoken = raw.replace(/\s+/g, ' ');
const voiceId = 'onwK4e9ZLuTAKqWW03F9'; // Daniel
const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`, {
  method: 'POST',
  headers: { 'xi-api-key': apiKey, 'content-type': 'application/json' },
  body: JSON.stringify({
    text: spoken,
    model_id: 'eleven_multilingual_v2',
    voice_settings: { stability: 0.55, similarity_boost: 0.75, style: 0.1, use_speaker_boost: true, speed: 1.0 },
  }),
});
if (!response.ok) {
  throw new Error(`ElevenLabs returned HTTP ${response.status}; response content was not logged.`);
}
const payload = await response.json();
const alignment = payload.normalized_alignment ?? payload.alignment;
if (!payload.audio_base64 || !alignment?.character_start_times_seconds || !alignment?.character_end_times_seconds) {
  throw new Error('ElevenLabs response did not include audio and character timings.');
}

const startTimes = alignment.character_start_times_seconds;
const endTimes = alignment.character_end_times_seconds;
const sentences = [];
let start = 0;
for (let i = 0; i < spoken.length; i += 1) {
  if (/[.!?]/.test(spoken[i]) && (i === spoken.length - 1 || spoken[i + 1] === ' ')) {
    sentences.push({ text: spoken.slice(start, i + 1), start: startTimes[start], end: endTimes[i] });
    start = i + 2;
  }
}
if (start < spoken.length) sentences.push({ text: spoken.slice(start), start: startTimes[start], end: endTimes[spoken.length - 1] });

mkdirSync(here, { recursive: true });
writeFileSync(audioPath, Buffer.from(payload.audio_base64, 'base64'), { flag: 'wx', mode: 0o644 });
writeFileSync(timingPath, `${JSON.stringify({
  provider: 'ElevenLabs', voice: 'Daniel', voice_id: voiceId, model: 'eleven_multilingual_v2',
  source: 'one continuous narration request with character-level timestamps',
  normalized_text: spoken, character_count: spoken.length,
  source_duration_seconds: endTimes[endTimes.length - 1], sentences,
  playback_rate: 1.05,
  rendered_duration_seconds: endTimes[endTimes.length - 1] / 1.05,
  timings_note: 'Sentence start/end values are source-take seconds; rendered timestamps are scaled by playback_rate.',
}, null, 2)}\n`, { flag: 'wx', mode: '0o644' });
console.log(JSON.stringify({ voice: 'Daniel', characters: spoken.length, duration_seconds: endTimes[endTimes.length - 1], sentences: sentences.length, audio_path: audioPath, timing_path: timingPath }));
