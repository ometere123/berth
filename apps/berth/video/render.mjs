import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'out');
const mode = process.argv[2] ?? 'all';
await mkdir(out, { recursive: true });
const browserExecutable = process.env.REMOTION_BROWSER ?? chromium.executablePath();
const serveUrl = await bundle({ entryPoint: join(here, 'src', 'index.tsx'), publicDir: join(here, 'public') });
const composition = await selectComposition({ serveUrl, id: 'Main', browserExecutable });

if (mode === 'stills') {
  const frames = (process.env.FRAMES ?? '0,700,1450,2050,2650,3300,4200').split(',').filter(Boolean).map(Number);
  for (const frame of frames) {
    await renderStill({ composition, serveUrl, frame, output: join(out, `qa-${frame}.png`), browserExecutable });
  }
  await renderStill({ composition: await selectComposition({ serveUrl, id: 'Thumbnail', browserExecutable }), serveUrl, output: join(out, 'berth-demo-thumbnail.png'), browserExecutable });
  console.log(`Rendered ${frames.length} QA stills and thumbnail.`);
  process.exit(0);
}

await renderMedia({
  composition,
  serveUrl,
  codec: 'h264',
  crf: 20,
  pixelFormat: 'yuv420p',
  audioCodec: 'aac',
  audioBitrate: '192k',
  outputLocation: join(out, 'berth-hackathon5-demo.mp4'),
  browserExecutable,
  concurrency: Number(process.env.CONCURRENCY ?? 2),
  onProgress: (() => {
    let reported = -1;
    return ({ progress }) => {
      const percent = Math.round(progress * 100);
      if (percent % 5 === 0 && percent !== reported) {
        reported = percent;
        process.stdout.write(`\r${percent}%`);
      }
    };
  })(),
});
await renderStill({ composition: await selectComposition({ serveUrl, id: 'Thumbnail', browserExecutable }), serveUrl, output: join(out, 'berth-demo-thumbnail.png'), browserExecutable });
await writeFile(join(out, 'render.json'), `${JSON.stringify({
  width: 1920,
  height: 1080,
  fps: 30,
  duration_frames: composition.durationInFrames,
  duration_seconds: composition.durationInFrames / composition.fps,
  codec: 'H.264/AAC',
  voice_source: 'audio/berth-narration-source.mp3',
  voice_playback_rate: 1.05,
  browser_footage: 'public/footage/showcase-tour.webm',
  synthetic_scenario_visible: true,
  provider_requests_during_recording: 0,
}, null, 2)}\n`);
console.log(`\nRendered ${join(out, 'berth-hackathon5-demo.mp4')}`);
