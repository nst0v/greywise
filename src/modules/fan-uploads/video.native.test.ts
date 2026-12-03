import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

import { describe, expect, it } from 'vitest';

import { env } from '@/lib/env';

import { processFanVideo } from './video';

const exec = promisify(execFile);
let nativeTools = true;
try {
  await exec(env.FFMPEG_PATH, ['-version']);
  await exec(env.FFPROBE_PATH, ['-version']);
} catch {
  nativeTools = false;
}
describe.skipIf(!nativeTools)('native fan video worker', () => {
  it.each([
    { fanCam: true, width: 720, height: 1280 },
    { fanCam: false, width: 404, height: 720 },
  ])(
    'encodes even MP4 frames, trims and strips location metadata (Fan Cam $fanCam)',
    async ({ fanCam, width, height }) => {
      const directory = await mkdtemp(path.join(os.tmpdir(), 'greywiese-video-test-'));
      try {
        const input = path.join(directory, 'input.mp4');
        await exec(env.FFMPEG_PATH, [
          '-nostdin',
          '-v',
          'error',
          '-f',
          'lavfi',
          '-i',
          'testsrc=size=90x160:rate=10',
          '-t',
          '2',
          '-c:v',
          'libx264',
          '-pix_fmt',
          'yuv420p',
          '-metadata',
          'location=+55.7500+037.6000/',
          '-y',
          input,
        ]);
        const processed = await processFanVideo(await readFile(input), {
          fanCam,
          trimStart: 0.3,
          trimEnd: 1.6,
        });
        expect(processed.duration).toBeCloseTo(1.3);
        expect(processed.poster.length).toBeGreaterThan(0);
        const output = path.join(directory, 'output.mp4');
        await writeFile(output, processed.video);
        const probe = await exec(env.FFPROBE_PATH, [
          '-v',
          'error',
          '-show_format',
          '-show_streams',
          '-of',
          'json',
          output,
        ]);
        const metadata = JSON.parse(probe.stdout) as {
          streams: { codec_type: string; width: number; height: number; codec_name: string }[];
          format: { duration: string; tags?: Record<string, string> };
        };
        expect(metadata.streams.find((stream) => stream.codec_type === 'video')).toMatchObject({
          width,
          height,
          codec_name: 'h264',
        });
        expect(Number(metadata.format.duration)).toBeLessThan(1.5);
        expect(metadata.format.tags).not.toHaveProperty('location');
        expect(probe.stdout).not.toContain('55.7500');
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    },
    30000,
  );
});
