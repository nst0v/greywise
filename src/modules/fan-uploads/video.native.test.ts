import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

import { describe, expect, it } from 'vitest';

import { env } from '@/lib/env';

import { durationFromVideoPackets, processFanVideo } from './video';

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
    { fanCam: true, width: 720, height: 1280, source: '90x160' },
    { fanCam: false, width: 404, height: 720, source: '90x160' },
    { fanCam: false, width: 1280, height: 720, source: '160x90' },
  ])(
    'encodes even MP4 frames, trims and strips location metadata (Fan Cam $fanCam)',
    async ({ fanCam, width, height, source }) => {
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
          `testsrc=size=${source}:rate=10`,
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
  it.each([
    { seconds: 2, fanCam: true, allowed: true },
    { seconds: 31, fanCam: true, allowed: false },
    { seconds: 61, fanCam: false, allowed: false },
  ])(
    'handles durationless live WebM and rejects overlong input ($seconds seconds)',
    async ({ seconds, fanCam, allowed }) => {
      const directory = await mkdtemp(path.join(os.tmpdir(), 'greywiese-webm-test-'));
      try {
        const input = path.join(directory, 'input.webm');
        await exec(env.FFMPEG_PATH, [
          '-nostdin',
          '-v',
          'error',
          '-f',
          'lavfi',
          '-i',
          'color=c=olive:size=16x16:rate=1',
          '-t',
          String(seconds),
          '-c:v',
          'libvpx',
          '-b:v',
          '10k',
          '-f',
          'webm',
          '-live',
          '1',
          '-y',
          input,
        ]);
        const probe = await exec(env.FFPROBE_PATH, [
          '-v',
          'error',
          '-show_format',
          '-of',
          'json',
          input,
        ]);
        expect(JSON.parse(probe.stdout)).not.toHaveProperty('format.duration');
        const result = processFanVideo(await readFile(input), { fanCam });
        if (!allowed) await expect(result).rejects.toThrow();
        else {
          const processed = await result;
          expect(processed.duration).toBeCloseTo(seconds);
          expect(processed.video.length).toBeGreaterThan(0);
          expect(processed.poster.length).toBeGreaterThan(0);
        }
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    },
    30000,
  );
});

describe('durationless WebM probe boundaries', () => {
  const streams = [{ index: 1, codec_type: 'video', avg_frame_rate: '20/1' }];
  it('handles MediaRecorder video packets without individual duration using the video frame rate', () => {
    const packets = [
      { codec_type: 'audio', stream_index: 0, pts_time: '0', duration_time: '0.06' },
      { codec_type: 'video', stream_index: 1, pts_time: '0.01' },
      { codec_type: 'video', stream_index: 1, pts_time: '0.06' },
    ];
    expect(durationFromVideoPackets({ packets }, streams)).toBeCloseTo(0.11);
  });
  it('rejects packet ceiling, missing timestamps, unknown frame duration and unbounded timestamps', () => {
    const packet = { codec_type: 'video', stream_index: 1, pts_time: '0', duration_time: '0.05' };
    expect(() =>
      durationFromVideoPackets({ packets: Array.from({ length: 20001 }, () => packet) }, streams),
    ).toThrow();
    expect(() =>
      durationFromVideoPackets({ packets: [{ ...packet, pts_time: undefined }] }, streams),
    ).toThrow();
    expect(() =>
      durationFromVideoPackets({ packets: [{ ...packet, duration_time: undefined }] }, [
        { index: 1, codec_type: 'video', avg_frame_rate: '0/0' },
      ]),
    ).toThrow();
    expect(() =>
      durationFromVideoPackets({ packets: [{ ...packet, pts_time: 'Infinity' }] }, streams),
    ).toThrow();
  });
});
